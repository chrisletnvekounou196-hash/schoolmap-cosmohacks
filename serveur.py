"""SchoolMap — serveur web (bibliothèque standard uniquement).

Chaque visiteur reçoit un cookie de session ; ses données (matières,
notes, formule, planning) sont conservées dans donnees/sessions/.

Endpoints :
    GET  /                  interface web
    GET  /api/etat          état complet + analyse de la session
    POST /api/action        {"action": ..., "donnees": {...}}
    POST /api/formule/apercu {"tokens": [...]}  (aperçu sans enregistrer)
"""

import json
import os
import secrets
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from app import actions, analyse
from app import etat as etat_module

BASE_DIR = Path(__file__).resolve().parent
DOSSIER_WEB = BASE_DIR / "web"
COOKIE_SESSION = "schoolmap_session"
PORT = int(os.environ.get("PORT", "5173"))
HOTE = os.environ.get("HOTE", "127.0.0.1")

TYPES_MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
}


def nouvel_id_session():
    return "visiteur_" + secrets.token_hex(12)


def reponse_etat(session_id):
    etat = etat_module.normaliser_etat(etat_module.charger_session(session_id))
    return {
        "etat": etat,
        "analyse": analyse.analyser_etat(etat),
        "sessionId": session_id,
    }


class Gestionnaire(BaseHTTPRequestHandler):
    # --- utilitaires ------------------------------------------------------
    def _lire_json(self):
        longueur = int(self.headers.get("Content-Length") or 0)
        if longueur == 0:
            return {}
        corps = self.rfile.read(longueur)
        try:
            return json.loads(corps.decode("utf-8") or "{}")
        except (ValueError, UnicodeDecodeError):
            return {}

    def _envoyer_json(self, objet, statut=200, en_tetes=None):
        corps = json.dumps(objet, ensure_ascii=False).encode("utf-8")
        self.send_response(statut)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(corps)))
        for cle, valeur in (en_tetes or {}).items():
            self.send_header(cle, valeur)
        self.end_headers()
        self.wfile.write(corps)

    def _session_depuis_cookie(self):
        entete = self.headers.get("Cookie") or ""
        for bloc in entete.split(";"):
            bloc = bloc.strip()
            if bloc.startswith(COOKIE_SESSION + "="):
                return bloc.split("=", 1)[1]
        return None

    def _obtenir_session(self, envoyer_cookie=False):
        """Retourne (session_id, entêtes à ajouter à la réponse)."""
        session_id = self._session_depuis_cookie()
        entetes = {}
        if not session_id:
            session_id = nouvel_id_session()
            entetes["Set-Cookie"] = (
                f"{COOKIE_SESSION}={session_id}; Path=/; HttpOnly; "
                "Max-Age=31536000; SameSite=Lax")
        return session_id, entetes

    def _servir_fichier(self, chemin):
        if not chemin.is_file():
            self.send_response(404)
            self.end_headers()
            self.wfile.write(b"Introuvable")
            return
        suffixe = chemin.suffix.lower()
        type_mime = TYPES_MIME.get(suffixe, "application/octet-stream")
        corps = chemin.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", type_mime)
        self.send_header("Content-Length", str(len(corps)))
        self.end_headers()
        self.wfile.write(corps)

    # --- routes -----------------------------------------------------------
    def do_GET(self):
        chemin_url = urlparse(self.path).path
        if chemin_url == "/api/etat":
            session_id, entetes = self._obtenir_session()
            self._envoyer_json(reponse_etat(session_id), en_tetes=entetes)
            return
        if chemin_url == "/":
            self._servir_fichier(DOSSIER_WEB / "index.html")
            return
        # Fichiers statiques de l'interface (js/, css/)
        relatif = chemin_url.lstrip("/")
        candidat = (DOSSIER_WEB / relatif).resolve()
        racine_web = DOSSIER_WEB.resolve()
        if racine_web not in candidat.parents and candidat != racine_web:
            self.send_response(403)
            self.end_headers()
            return
        self._servir_fichier(candidat)

    def do_POST(self):
        chemin_url = urlparse(self.path).path
        session_id, entetes = self._obtenir_session()
        if chemin_url == "/api/action":
            charge = self._lire_json()
            action = charge.get("action")
            donnees = charge.get("donnees") or {}
            etat = etat_module.normaliser_etat(
                etat_module.charger_session(session_id))
            message = actions.appliquer_action(etat, action, donnees)
            etat_module.sauver_session(etat, session_id)
            resultat = reponse_etat(session_id)
            resultat["message"] = message
            self._envoyer_json(resultat, en_tetes=entetes)
            return
        if chemin_url == "/api/formule/apercu":
            charge = self._lire_json()
            tokens = charge.get("tokens") or []
            etat = etat_module.normaliser_etat(
                etat_module.charger_session(session_id))
            apercu = analyse.analyser_etat(etat, tokens=tokens)
            self._envoyer_json({"analyse": apercu}, en_tetes=entetes)
            return
        self.send_response(404)
        self.end_headers()

    def log_message(self, format, *args):  # journal concis dans le terminal
        print("%s - %s" % (self.address_string(), format % args))


def main():
    serveur = ThreadingHTTPServer((HOTE, PORT), Gestionnaire)
    print(f"SchoolMap demarre sur http://{HOTE}:{PORT}")
    try:
        serveur.serve_forever()
    except KeyboardInterrupt:
        print("\nArret du serveur.")


if __name__ == "__main__":
    main()
