"""Etat central de l'application : structure, valeurs par defaut, sauvegarde JSON.

L'etat est un simple dictionnaire (donc du JSON). Il est conserve cote serveur
dans donnees/etat.json et renvoye au navigateur a chaque reponse de l'API.
"""
import copy
import json
import random
import time
from pathlib import Path

from . import formules
from .couleurs import PRESETS_COULEUR

RACINE = Path(__file__).resolve().parent.parent
CHEMIN_ETAT = RACINE / "donnees" / "etat.json"
CHEMIN_SAUVEGARDE = RACINE / "donnees" / "sauvegarde.json"
CHEMIN_SESSIONS = RACINE / "donnees" / "sessions"


def matieres_de_depart():
    noms = [
        ("sub_math", "Mathematiques", 4, True),
        ("sub_pct", "Physique-Chimie", 4, False),
        ("sub_fr", "Francais", 3, False),
        ("sub_svt", "SVT", 3, True),
        ("sub_ang", "Anglais", 2, True),
        ("sub_hg", "Histoire-Geographie", 2, False),
        ("sub_philo", "Philosophie", 2, False),
        ("sub_eps", "EPS", 1, False),
    ]
    return [
        {
            "id": id_,
            "name": nom,
            "weight": poids,
            "isStrong": forte,
            "customTarget": None,
            "color": copy.deepcopy(PRESETS_COULEUR[i]),
        }
        for i, (id_, nom, poids, forte) in enumerate(noms)
    ]


def etat_par_defaut():
    return {
        "organisation": "trimestre",
        "periodeActive": "T1",
        "setupDone": False,
        "formulaPreset": "default",
        "isCustomFormula": False,
        "formulaTokens": formules.jetons_defaut(),
        "targetAverage": 14.5,
        "selectedSubjectId": "sub_math",
        "rescueDismissed": False,
        "subjects": matieres_de_depart(),
        "grades": [],
        "studyPlan": {},
    }


def etat_exemple():
    import datetime

    maintenant = datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00", "Z")
    exemples = [
        ("s_1", "sub_math", "interro", 15.5),
        ("s_2", "sub_math", "interro", 14.5),
        ("s_3", "sub_math", "devoir1", 14.0),
        ("s_4", "sub_pct", "interro", 14.0),
        ("s_5", "sub_pct", "devoir1", 13.5),
        ("s_6", "sub_fr", "interro", 11.5),
        ("s_7", "sub_fr", "devoir1", 12.0),
        ("s_8", "sub_svt", "interro", 15.0),
        ("s_9", "sub_ang", "interro", 16.0),
        ("s_10", "sub_hg", "interro", 13.0),
        ("s_11", "sub_philo", "interro", 11.5),
        ("s_12", "sub_eps", "devoir1", 16.0),
    ]
    etat = etat_par_defaut()
    etat["setupDone"] = True
    etat["grades"] = [
        {"id": id_, "subjectId": matiere, "type": type_, "value": valeur, "date": maintenant}
        for id_, matiere, type_, valeur in exemples
    ]
    return etat


def normaliser_etat(candidat):
    """Fusionne un etat recu (fichier ou import JSON) avec les valeurs par defaut.

    Meme regle que la version JS : on ne remplace un champ que s'il est valide.
    """
    defaut = etat_par_defaut()
    source = candidat if isinstance(candidat, dict) else {}
    etat = {**defaut, **source}
    if etat.get("organisation") not in ("trimestre", "semestre"):
        etat["organisation"] = "trimestre"
    if etat.get("periodeActive") not in formules.periodes(etat["organisation"]):
        etat["periodeActive"] = formules.premiere_periode(etat["organisation"])
    if not (isinstance(source.get("formulaTokens"), list) and source["formulaTokens"]):
        etat["formulaTokens"] = defaut["formulaTokens"]
    if not (isinstance(source.get("subjects"), list) and source["subjects"]):
        etat["subjects"] = defaut["subjects"]
    if not isinstance(source.get("grades"), list):
        etat["grades"] = []
    if not isinstance(source.get("studyPlan"), dict):
        etat["studyPlan"] = {}
    return etat


def charger_etat():
    try:
        texte = CHEMIN_ETAT.read_text(encoding="utf-8")
        return normaliser_etat(json.loads(texte))
    except Exception:
        return etat_par_defaut()


def sauvegarder_etat(etat):
    CHEMIN_ETAT.parent.mkdir(parents=True, exist_ok=True)
    CHEMIN_ETAT.write_text(json.dumps(etat, ensure_ascii=False, indent=2), encoding="utf-8")


def _chemin_session(session_id):
    return CHEMIN_SESSIONS / f"{session_id}.json"


def _chemin_sauvegarde(session_id=None):
    if session_id is None:
        return CHEMIN_SAUVEGARDE
    return CHEMIN_SESSIONS / f"{session_id}.sauvegarde.json"


def charger_etat_session(session_id):
    """Etat d'une session visiteur (donnees/sessions/<id>.json).

    Chaque navigateur a sa session : ses notes ne sont donc visibles
    que par lui. La toute premiere session d'une installation existante
    herite de donnees/etat.json ; les suivantes partent de l'etat par
    defaut, vierge.
    """
    chemin = _chemin_session(session_id)
    if chemin.is_file():
        try:
            return normaliser_etat(json.loads(chemin.read_text(encoding="utf-8")))
        except Exception:
            return etat_par_defaut()
    sessions_existantes = []
    if CHEMIN_SESSIONS.is_dir():
        sessions_existantes = [
            p for p in CHEMIN_SESSIONS.glob("*.json") if not p.name.endswith(".sauvegarde.json")
        ]
    if not sessions_existantes and CHEMIN_ETAT.is_file():
        return charger_etat()
    return etat_par_defaut()


def sauvegarder_etat_session(etat, session_id):
    chemin = _chemin_session(session_id)
    chemin.parent.mkdir(parents=True, exist_ok=True)
    chemin.write_text(json.dumps(etat, ensure_ascii=False, indent=2), encoding="utf-8")


def sauvegarder_sauvegarde(etat, session_id=None):
    """Copie de l'etat courant avant un chargement d'exemple.

    Sans session : donnees/sauvegarde.json. Avec une session visiteur :
    donnees/sessions/<id>.sauvegarde.json, pour ne pas melanger les
    restaurations entre visiteurs.
    """
    chemin = _chemin_sauvegarde(session_id)
    chemin.parent.mkdir(parents=True, exist_ok=True)
    chemin.write_text(
        json.dumps(copy.deepcopy(etat), ensure_ascii=False, indent=2), encoding="utf-8"
    )


def charger_sauvegarde(session_id=None):
    try:
        return normaliser_etat(json.loads(_chemin_sauvegarde(session_id).read_text(encoding="utf-8")))
    except Exception:
        return None


def sauvegarde_existe(session_id=None):
    return _chemin_sauvegarde(session_id).is_file()


def supprimer_sauvegarde(session_id=None):
    try:
        _chemin_sauvegarde(session_id).unlink()
    except FileNotFoundError:
        pass


def nouvel_id(prefixe):
    return f"{prefixe}{int(time.time() * 1000)}_{random.randint(0, 9999)}"


def inserer_ou_remplacer_note(etat, matiere_id, type_epreuve, valeur):
    """Une seule note par (matiere, periode, epreuve hors interro).

    Les interrogations s'empilent. La note est rattachee a la periode
    active de l'etat : les notes des autres periodes sont conservees
    telles quelles et ne sont jamais ecrasees par une saisie ici.
    """
    valeur = float(valeur)
    periode = formules.convertir_periode(
        etat.get("periodeActive"), etat.get("organisation")
    )
    if type_epreuve != "interro":
        for note in etat["grades"]:
            if (
                note["subjectId"] == matiere_id
                and note["type"] == type_epreuve
                and formules.periode_de_note(note, etat) == periode
            ):
                ancienne = float(note["value"])
                note["value"] = valeur
                note["periode"] = periode
                import datetime

                note["date"] = datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00", "Z")
                return {"replaced": True, "previous": ancienne}
    import datetime

    etat["grades"].append(
        {
            "id": nouvel_id("g_"),
            "subjectId": matiere_id,
            "type": type_epreuve,
            "value": valeur,
            "periode": periode,
            "date": datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00", "Z"),
        }
    )
    return {"replaced": False}
