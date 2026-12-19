"""État d'une session visiteur : création, persistance fichier, et
opérations de base (matières, notes, formule, objectif, planning)."""

import copy
import json
import os
import random
import time
from pathlib import Path

from app import formules

BASE_DIR = Path(__file__).resolve().parent.parent
DOSSIER_DONNEES = BASE_DIR / "donnees" / "sessions"

# Suffixe pour les données locales d'une session : une session par visiteur.
_SUFFIXE = ".json"


def _chemin_session(session_id):
    return DOSSIER_DONNEES / f"{session_id}{_SUFFIXE}"


def nouvel_id(prefixe):
    return f"{prefixe}{int(time.time() * 1000)}_{random.randint(0, 9999)}"


# ---------------------------------------------------------------------------
# État initial
# ---------------------------------------------------------------------------

def etat_vierge():
    """État d'une session neuve, avec les matières par défaut."""
    organisation = "trimestre"
    return {
        "organisation": organisation,
        "periodeActive": formules.premiere_periode(organisation),
        "periodeVisions": [],
        "setupDone": False,
        "langue": "fr",
        "subjects": [
            {"id": nouvel_id("s"), "name": "Mathematiques", "weight": 4},
            {"id": nouvel_id("s"), "name": "Physique-Chimie", "weight": 3},
            {"id": nouvel_id("s"), "name": "Lettres", "weight": 2},
            {"id": nouvel_id("s"), "name": "Histoire-Geographie", "weight": 2},
            {"id": nouvel_id("s"), "name": "Anglais", "weight": 2},
            {"id": nouvel_id("s"), "name": "EPS", "weight": 1},
        ],
        "grades": [],
        "selectedSubjectId": None,
        "parametres": {
            "devoirs": ["devoir1", "devoir2"],
            "examens": ["examen"],
            "extras": [],
        },
        "objectifs": {},
        "formulaTokens": formules.formule_defaut_tokens(),
        "formulaPreset": "default",
        "isCustomFormula": False,
        "planning": [],
    }


def etat_exemple():
    """Exemple rempli, pour découvrir l'application sans tout saisir."""
    etat = etat_vierge()
    etat["setupDone"] = True
    etat["grades"] = []
    periode = etat["periodeActive"]

    notes_exemple = {
        "Mathematiques": [("interro", 11), ("interro", 13),
                          ("devoir1", 12.5), ("devoir2", 14)],
        "Physique-Chimie": [("interro", 9), ("interro", 12),
                            ("devoir1", 11), ("devoir2", 13.5)],
        "Lettres": [("interro", 14), ("interro", 15),
                    ("devoir1", 13), ("devoir2", 16)],
        "Histoire-Geographie": [("interro", 12), ("interro", 10),
                                ("devoir1", 11.5), ("devoir2", 12)],
        "Anglais": [("interro", 13), ("interro", 14),
                    ("devoir1", 15), ("devoir2", 12.5)],
        "EPS": [("interro", 16), ("interro", 17),
                ("devoir1", 15), ("devoir2", 18)],
    }
    for matiere in etat["subjects"]:
        for type_epreuve, valeur in notes_exemple.get(matiere["name"], []):
            etat["grades"].append({
                "id": nouvel_id("g"),
                "subjectId": matiere["id"],
                "type": type_epreuve,
                "value": valeur,
                "periode": periode,
            })
        if matiere["name"] == "Mathematiques":
            etat["selectedSubjectId"] = matiere["id"]
    return etat


# ---------------------------------------------------------------------------
# Persistance
# ---------------------------------------------------------------------------

def charger_session(session_id):
    """Charge l'état d'une session, ou en crée un neuf si inexistant."""
    chemin = _chemin_session(session_id)
    if chemin.exists():
        etat = json.loads(chemin.read_text(encoding="utf-8"))
        etat.setdefault("periodeVisions", [])
        etat.setdefault("parametres", {
            "devoirs": ["devoir1", "devoir2"],
            "examens": ["examen"],
            "extras": [],
        })
        return etat
    return etat_vierge()


def sauver_session(etat, session_id):
    DOSSIER_DONNEES.mkdir(parents=True, exist_ok=True)
    _chemin_session(session_id).write_text(
        json.dumps(etat, ensure_ascii=False, indent=2), encoding="utf-8")


def supprimer_session(session_id):
    try:
        _chemin_session(session_id).unlink()
    except FileNotFoundError:
        pass


# ---------------------------------------------------------------------------
# Normalisation (compatibilité avec d'anciens états importés)
# ---------------------------------------------------------------------------

def normaliser_etat(etat):
    """Complète/met à niveau un état chargé ou importé."""
    vierge = etat_vierge()
    for cle, valeur in vierge.items():
        etat.setdefault(cle, copy.deepcopy(valeur))
    etat.setdefault("periodeVisions", [])
    etat.setdefault("parametres", vierge["parametres"])
    for cle in ("devoirs", "examens", "extras"):
        etat["parametres"].setdefault(cle, vierge["parametres"][cle])
    if etat.get("organisation") not in ("trimestre", "semestre"):
        etat["organisation"] = "trimestre"
    if etat.get("periodeActive") not in formules.periodes(etat["organisation"]):
        etat["periodeActive"] = formules.premiere_periode(etat["organisation"])
    return etat


def periode_de_note(note, etat):
    """Période normalisée d'une note pour l'organisation de l'état."""
    organisation = etat.get("organisation")
    code = note.get("periode")
    if code in formules.periodes(organisation):
        return code
    if code:
        return formules.convertir_periode(code, organisation)
    return formules.premiere_periode(organisation)


def note_dans_periode_active(note, etat):
    return periode_de_note(note, etat) == etat.get("periodeActive")


# ---------------------------------------------------------------------------
# Opérations sur les notes
# ---------------------------------------------------------------------------

def inserer_ou_remplacer_note(etat, matiere_id, type_epreuve, valeur):
    """Une seule note par (matière, période, épreuve hors interrogation).

    Les interrogations s'empilent. La note est rattachée à la période
    active : les notes des autres périodes sont conservées telles quelles.
    """
    valeur = float(valeur)
    periode = etat.get("periodeActive")
    if type_epreuve != "interro":
        for note in etat["grades"]:
            if (note["subjectId"] == matiere_id
                    and note["type"] == type_epreuve
                    and periode_de_note(note, etat) == periode):
                note["value"] = valeur
                return note
    nouvelle = {
        "id": nouvel_id("g"),
        "subjectId": matiere_id,
        "type": type_epreuve,
        "value": valeur,
        "periode": periode,
    }
    etat["grades"].append(nouvelle)
    return nouvelle


def supprimer_note(etat, note_id):
    etat["grades"] = [n for n in etat["grades"] if n["id"] != note_id]


# ---------------------------------------------------------------------------
# Opérations sur les matières
# ---------------------------------------------------------------------------

def ajouter_matiere(etat, nom, coefficient):
    matiere = {
        "id": nouvel_id("s"),
        "name": nom,
        "weight": int(coefficient),
    }
    etat["subjects"].append(matiere)
    return matiere


def supprimer_matiere(etat, matiere_id):
    etat["subjects"] = [s for s in etat["subjects"] if s["id"] != matiere_id]
    etat["grades"] = [g for g in etat["grades"] if g["subjectId"] != matiere_id]
    if etat.get("selectedSubjectId") == matiere_id:
        etat["selectedSubjectId"] = None


def definir_matiere_selectionnee(etat, matiere_id):
    if any(s["id"] == matiere_id for s in etat["subjects"]):
        etat["selectedSubjectId"] = matiere_id
