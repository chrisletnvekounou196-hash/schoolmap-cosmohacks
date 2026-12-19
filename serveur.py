#!/usr/bin/env python3
"""Serveur SchoolMap v2 - Python bibliotheque standard uniquement.

- Sert les fichiers statiques du dossier web/ (HTML, CSS, JS d'affichage)
- Expose une API JSON :
    GET  /api/etat                etat + analyse complete
    POST /api/action              {action, parametres} -> etat + analyse
    POST /api/whatif/init         scenarios What-If de depart
    POST /api/whatif/evaluer      {simulations} -> scores des scenarios
    POST /api/formule/apercu      {tokens} -> note d'essai de la formule
- Un verrou (threading.Lock) serialise les acces aux etats.
- Chaque navigateur a sa propre session (cookie schoolmap-session) :
  son etat est conserve dans donnees/sessions/<id>.json et ne peut pas
  etre vu ni modifie par les autres visiteurs. Sans cookie, une session
  vierge est creee (la toute premiere herite de donnees/etat.json).
"""
import json
import mimetypes
import os
import re
import threading
import traceback
import uuid
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

from app import actions
from app import analyse as analyse_module
from app import couleurs, moteur_c
from app.etat import charger_etat_session, sauvegarde_existe, sauvegarder_etat_session

RACINE = Path(__file__).resolve().parent
RACINE_WEB = RACINE / "web"
# Port et hote configurables par environnement (hebergement cloud type
# Render/Railway imposent PORT et 0.0.0.0) ; defauts pour l'usage local.
PORT = int(os.environ.get("PORT", "5173"))
HOTE = os.environ.get("HOTE", "localhost")

ETATS_SESSIONS = {}
VERROU = threading.Lock()
MOTIF_SESSION = re.compile(r"[a-f0-9]{32}")


def _etat_session(session_id):
    """Etat en memoire de la session (charge depuis son fichier au besoin)."""
    etat = ETATS_SESSIONS.get(session_id)
    if etat is None:
        etat = charger_etat_session(session_id)
        couleurs.garantir_couleurs_uniques(etat["subjects"])
        ETATS_SESSIONS[session_id] = etat
    return etat


def reponse_complete(etat, session_id, message=None, kind="success", extra=None):
    payload = {
        "ok": True,
        "etat": etat,
        "analyse": analyse_module.analyser(etat),
        "sauvegardeDisponible": sauvegarde_existe(session_id),
    }
    if message is not None:
        payload["message"] = message
        payload["kind"] = kind
    if extra:
        payload.update(extra)
    return payload


def reponse_erreur(etat, message, kind="error"):
    return {
        "ok": False,
        "message": message,
        "kind": kind,
        "etat": etat,
        "analyse": analyse_module.analyser(etat),
    }


class Gestionnaire(BaseHTTPRequestHandler):
    _session_id_valide = None
    _nouvelle_session = False

    def _session_id(self):
        """Identifiant de session du navigateur (cookie), cree si absent.

        L'identifiant est un UUID hexadecima de 32 caracteres, anonyme :
        il ne contient aucune donnee personnelle et ne sert qu'a retrouver
        le fichier de donnees de ce navigateur.
        """
        if self._session_id_valide:
            return self._session_id_valide
        valeur = None
        try:
            cookies = SimpleCookie()
            cookies.load(self.headers.get("Cookie", ""))
            morsel = cookies.get("schoolmap-session")
            if morsel is not None:
                valeur = morsel.value
        except Exception:
            valeur = None
        if valeur and MOTIF_SESSION.fullmatch(valeur):
            self._session_id_valide = valeur
            self._nouvelle_session = False
        else:
            self._session_id_valide = uuid.uuid4().hex
            self._nouvelle_session = True
        return self._session_id_valide

    def _entete_session(self):
        if not self._nouvelle_session:
            return
        securise = "; Secure" if self.headers.get("X-Forwarded-Proto") == "https" else ""
        self.send_header(
            "Set-Cookie",
            f"schoolmap-session={self._session_id_valide}; Path=/; HttpOnly; "
            f"SameSite=Lax; Max-Age=2592000{securise}",
        )

    def _envoyer_json(self, payload, statut=200):
        corps = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(statut)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(corps)))
        self._entete_session()
        self.end_headers()
        self.wfile.write(corps)

    def _lire_json(self):
        longueur = int(self.headers.get("Content-Length") or 0)
        if longueur <= 0:
            return {}
        brut = self.rfile.read(longueur)
        return json.loads(brut.decode("utf-8"))

    # -- GET : fichiers statiques ou etat ----------------------------------
    def do_GET(self):
        session_id = self._session_id()
        chemin = urlparse(self.path).path
        if chemin == "/api/etat":
            with VERROU:
                self._envoyer_json(reponse_complete(_etat_session(session_id), session_id))
            return
        if chemin.startswith("/api/"):
            self._envoyer_json({"ok": False, "message": "Route API inconnue."}, statut=404)
            return
        self._servir_statique(chemin)

    def _servir_statique(self, chemin):
        relatif = "index.html" if chemin == "/" else unquote(chemin.lstrip("/"))
        cible = (RACINE_WEB / relatif).resolve()
        racine_resolue = RACINE_WEB.resolve()
        if cible != racine_resolue and racine_resolue not in cible.parents:
            self.send_error(403)
            return
        if not cible.is_file():
            self.send_error(404)
            return
        corps = cible.read_bytes()
        type_mime = mimetypes.guess_type(str(cible))[0] or "application/octet-stream"
        self.send_response(200)
        self.send_header("Content-Type", type_mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(corps)))
        self._entete_session()
        self.end_headers()
        self.wfile.write(corps)

    # -- POST : actions metier ---------------------------------------------
    def do_POST(self):
        session_id = self._session_id()
        chemin = urlparse(self.path).path
        try:
            corps = self._lire_json()
        except Exception:
            self._envoyer_json(
                {"ok": False, "message": "Donnees JSON invalides.", "kind": "error"}, statut=400
            )
            return

        try:
            if chemin == "/api/action":
                self._traiter_action(corps, session_id)
            elif chemin == "/api/whatif/init":
                with VERROU:
                    etat = _etat_session(session_id)
                    analyse = analyse_module.analyser(etat)
                    simulations, actuels = actions.simulations_initiales(etat, analyse)
                    scores = actions.evaluer_simulations(etat, simulations)
                    self._envoyer_json(
                        {"ok": True, "simulations": simulations, "actuels": actuels, **scores}
                    )
            elif chemin == "/api/whatif/evaluer":
                with VERROU:
                    scores = actions.evaluer_simulations(
                        _etat_session(session_id), corps.get("simulations") or {}
                    )
                    self._envoyer_json({"ok": True, **scores})
            elif chemin == "/api/formule/apercu":
                with VERROU:
                    jetons = corps.get("tokens") or []
                    essai = {
                        "interro": 12, "devoir1": 14, "devoir2": 15,
                        "devoir3": 16, "exam": 15, "tp": 16,
                    }
                    score = moteur_c.evaluer_formule(jetons, essai, _etat_session(session_id))
                    self._envoyer_json({"ok": True, "score": score})
            else:
                self._envoyer_json(
                    {"ok": False, "message": "Route API inconnue.", "kind": "error"}, statut=404
                )
        except Exception:
            traceback.print_exc()
            self._envoyer_json(
                {"ok": False, "message": "Erreur serveur inattendue.", "kind": "error"}, statut=500
            )

    def _traiter_action(self, corps, session_id):
        action = corps.get("action")
        params = corps.get("params") or {}
        with VERROU:
            etat = _etat_session(session_id)
            try:
                resultat = actions.executer(etat, action, params, session_id=session_id)
            except actions.ErreurAction as erreur:
                self._envoyer_json(reponse_erreur(etat, erreur.message, erreur.kind))
                return
            sauvegarder_etat_session(etat, session_id)
            self._envoyer_json(
                reponse_complete(
                    etat,
                    session_id,
                    message=resultat.get("message"),
                    kind=resultat.get("kind", "success"),
                    extra=resultat.get("extra") or None,
                )
            )


def main():
    print("SchoolMap v2 (Python + C + JS d'affichage)")
    print(f"Moteur C : {'disponible (DLL ou executable)' if moteur_c.moteur_c_disponible() else 'absent, repli Python'}")
    if HOTE in ("localhost", "127.0.0.1"):
        print(f"Ouvre http://localhost:{PORT} dans ton navigateur (Ctrl+C pour arreter)")
    else:
        print(f"Serveur demarre sur {HOTE}:{PORT} (Ctrl+C pour arreter)")
    serveur = ThreadingHTTPServer((HOTE, PORT), Gestionnaire)
    serveur.serve_forever()


if __name__ == "__main__":
    main()
