"""Actions metier : chaque interaction de l'interface devient une fonction Python.

Le JavaScript envoie {action, parametres}, Python modifie l'etat, recalcule
l'analyse complete et renvoie etat + analyse + message a afficher.
"""
import copy
import datetime

from . import analyse as analyse_module
from . import couleurs, formules, moteur_c, planification
from . import etat as etat_module
from .etat import etat_exemple, inserer_ou_remplacer_note, nouvel_id, normaliser_etat

MOIS_COURTS_FR = ["janv.", "fevr.", "mars", "avr.", "mai", "juin", "juil.", "aout", "sept.", "oct.", "nov.", "dec."]


class ErreurAction(Exception):
    def __init__(self, message, kind="warning"):
        super().__init__(message)
        self.message = message
        self.kind = kind


def _remplacer_etat(etat, nouveau):
    etat.clear()
    etat.update(nouveau)


def _est_etat_exemple(etat):
    """True si l'etat courant est l'exemple charge (notes s_1, s_2...).

    Sert a ne pas ecraser une sauvegarde utilisateur existante quand on
    recharge l'exemple alors qu'il est deja affiche.
    """
    grades = etat.get("grades") or []
    return bool(grades) and all(str(g.get("id", "")).startswith("s_") for g in grades)


def _trouver_matiere(etat, matiere_id):
    matiere = next((m for m in etat["subjects"] if m["id"] == matiere_id), None)
    if matiere is None:
        raise ErreurAction("Matiere introuvable.", "error")
    return matiere


def _valider_note(valeur):
    try:
        nombre = float(valeur)
    except (TypeError, ValueError):
        raise ErreurAction("Saisis une note comprise entre 0 et 20.")
    if nombre < 0 or nombre > 20:
        raise ErreurAction("Saisis une note comprise entre 0 et 20.")
    return nombre


def _valider_formule(etat, jetons):
    if not isinstance(jetons, list) or not jetons:
        raise ErreurAction(
            "La formule ne peut pas etre evaluee. Verifie les blocs et parentheses.", "error"
        )
    essai = {"interro": 12, "devoir1": 14, "devoir2": 15, "devoir3": 16, "exam": 15, "tp": 16}
    if moteur_c.evaluer_formule(jetons, essai, etat) is None:
        raise ErreurAction(
            "La formule ne peut pas etre evaluee. Verifie les blocs et parentheses.", "error"
        )


def _ajouter_matiere(etat, nom, poids):
    nom = (nom or "").strip()
    try:
        poids = float(poids)
    except (TypeError, ValueError):
        poids = 0
    if not nom or poids <= 0:
        raise ErreurAction("Indique un nom et un coefficient superieur a 0.")
    matiere = {
        "id": nouvel_id("sub_"),
        "name": nom,
        "weight": poids,
        "isStrong": False,
        "customTarget": None,
        "color": couleurs.creer_couleur_unique(etat["subjects"]),
    }
    etat["subjects"].append(matiere)
    return matiere


def _supprimer_matiere(etat, matiere_id):
    if len(etat["subjects"]) <= 1:
        raise ErreurAction("Garde au moins une matiere.")
    etat["subjects"] = [m for m in etat["subjects"] if m["id"] != matiere_id]
    etat["grades"] = [n for n in etat["grades"] if n["subjectId"] != matiere_id]
    if etat.get("selectedSubjectId") == matiere_id and etat["subjects"]:
        etat["selectedSubjectId"] = etat["subjects"][0]["id"]


def _modifier_matiere(etat, matiere_id, champ, valeur, depuis_setup=False):
    matiere = _trouver_matiere(etat, matiere_id)
    if champ == "name" and str(valeur).strip():
        matiere["name"] = str(valeur).strip()
    elif champ == "weight":
        try:
            poids = float(valeur)
        except (TypeError, ValueError):
            return
        if poids > 0:
            matiere["weight"] = poids
    elif champ == "isStrong":
        matiere["isStrong"] = bool(valeur)
        if not depuis_setup:
            matiere["customTarget"] = None
    else:
        matiere[champ] = valeur


def _liste_taches(etat, date_iso):
    return etat["studyPlan"].setdefault(date_iso, [])


def executer(etat, action, params, session_id=None):
    """Applique une action. Retourne {message, kind, extra} pour la reponse API."""
    params = params or {}
    resultat = {"message": None, "kind": "success", "extra": {}}

    if action == "definir_organisation":
        organisation = params.get("organisation")
        if organisation not in ("trimestre", "semestre"):
            raise ErreurAction("Organisation invalide.", "error")
        if organisation != etat.get("organisation"):
            for note in etat.get("grades", []):
                note["periode"] = formules.convertir_periode(note.get("periode"), organisation)
            etat["periodeActive"] = formules.convertir_periode(
                etat.get("periodeActive"), organisation
            )
        etat["organisation"] = organisation
        if etat.get("periodeActive") not in formules.periodes(organisation):
            etat["periodeActive"] = formules.premiere_periode(organisation)
        resultat["message"] = f"Organisation definie : {organisation}."
        return resultat

    if action == "definir_periode":
        periode = params.get("periode")
        if periode not in formules.periodes(etat.get("organisation")):
            raise ErreurAction("Periode invalide.", "error")
        etat["periodeActive"] = periode
        return resultat

    if action == "charger_exemple":
        # Sauvegarde du travail courant AVANT remplacement (sauf si l'etat
        # affiche est deja l'exemple, pour ne pas perdre la sauvegarde).
        if not _est_etat_exemple(etat):
            etat_module.sauvegarder_sauvegarde(copy.deepcopy(etat), session_id)
        _remplacer_etat(etat, etat_exemple())
        couleurs.garantir_couleurs_uniques(etat["subjects"])
        analyse = analyse_module.analyser(etat)
        planification.generer_semaine(
            etat, analyse["forecasts"], planification.date_iso(datetime.date.today())
        )
        resultat["message"] = "Exemple charge."
        return resultat

    if action == "restaurer_sauvegarde":
        sauvegarde = etat_module.charger_sauvegarde(session_id)
        if sauvegarde is None:
            raise ErreurAction("Aucune sauvegarde disponible.", "error")
        _remplacer_etat(etat, sauvegarde)
        etat_module.supprimer_sauvegarde(session_id)
        resultat["message"] = "Sauvegarde restauree."
        return resultat

    if action == "definir_objectif":
        try:
            valeur = float(params.get("value"))
        except (TypeError, ValueError):
            raise ErreurAction("Objectif invalide.")
        etat["targetAverage"] = max(0.0, min(20.0, valeur))
        etat["rescueDismissed"] = False
        return resultat

    if action == "appliquer_sauvetage":
        analyse = analyse_module.analyser(etat)
        etat["targetAverage"] = analyse["suggestedRescueTarget"]
        etat["rescueDismissed"] = True
        resultat["message"] = f"Nouvel objectif fixe a {float(etat['targetAverage']):.2f}/20."
        return resultat

    if action == "ignorer_sauvetage":
        etat["rescueDismissed"] = True
        return resultat

    if action == "enregistrer_formule":
        jetons = params.get("tokens")
        _valider_formule(etat, jetons)
        etat["formulaTokens"] = copy.deepcopy(jetons)
        etat["isCustomFormula"] = jetons != formules.jetons_defaut()
        if params.get("preset"):
            etat["formulaPreset"] = params["preset"]
        resultat["message"] = "Formule enregistree."
        return resultat

    if action == "reinitialiser_formule":
        etat["formulaTokens"] = formules.jetons_defaut()
        etat["formulaPreset"] = "default"
        etat["isCustomFormula"] = False
        resultat["message"] = "Formule par defaut retablie."
        return resultat

    if action == "ajouter_matiere_reglages":
        matiere = _ajouter_matiere(etat, params.get("name"), params.get("weight"))
        resultat["message"] = f'Matiere "{matiere["name"]}" ajoutee.'
        return resultat

    if action == "ajouter_matiere_setup":
        _ajouter_matiere(etat, params.get("name"), params.get("weight"))
        return resultat

    if action == "modifier_matiere":
        _modifier_matiere(etat, params["id"], params["field"], params.get("value"))
        return resultat

    if action == "modifier_matiere_setup":
        _modifier_matiere(etat, params["id"], params["field"], params.get("value"), depuis_setup=True)
        return resultat

    if action == "supprimer_matiere":
        _supprimer_matiere(etat, params["id"])
        resultat.update(message="Matiere supprimee.", kind="info")
        return resultat

    if action == "supprimer_matiere_setup":
        _supprimer_matiere(etat, params["id"])
        return resultat

    if action == "nouvelle_couleur":
        matiere = _trouver_matiere(etat, params["id"])
        matiere["color"] = couleurs.nouvelle_couleur_aleatoire(
            etat["subjects"], matiere["id"]
        )
        resultat.update(
            message=f"Nouvelle couleur attribuee a {matiere['name']}.", kind="info"
        )
        return resultat

    if action in ("note_upsert", "note_setup_upsert"):
        valeur = _valider_note(params.get("value"))
        matiere_id = params["subjectId"]
        type_epreuve = params["type"]
        _trouver_matiere(etat, matiere_id)
        etat["selectedSubjectId"] = matiere_id
        bilan = inserer_ou_remplacer_note(etat, matiere_id, type_epreuve, valeur)
        etiquette = formules.etiquette_variable(type_epreuve)
        if action == "note_upsert":
            if bilan["replaced"]:
                resultat.update(
                    message=f"{etiquette} mis a jour ({bilan['previous']:.2f} -> {valeur:.2f}/20).",
                    kind="info",
                )
            else:
                resultat["message"] = "Note enregistree."
        else:
            resultat["message"] = (
                f"{etiquette} mis a jour." if bilan["replaced"] else "Note ajoutee."
            )
        return resultat

    if action == "supprimer_note":
        etat["grades"] = [n for n in etat["grades"] if n["id"] != params["id"]]
        resultat.update(message="Note supprimee.", kind="info")
        return resultat

    if action == "supprimer_note_setup":
        etat["grades"] = [n for n in etat["grades"] if n["id"] != params["id"]]
        return resultat

    if action == "terminer_setup":
        jetons = params.get("tokens")
        _valider_formule(etat, jetons)
        etat["formulaTokens"] = copy.deepcopy(jetons)
        if params.get("preset"):
            etat["formulaPreset"] = params["preset"]
        etat["isCustomFormula"] = jetons != formules.jetons_defaut()
        if params.get("target") is not None:
            etat["targetAverage"] = max(0.0, min(20.0, float(params["target"])))
        if not any(m["id"] == etat.get("selectedSubjectId") for m in etat["subjects"]):
            if etat["subjects"]:
                etat["selectedSubjectId"] = etat["subjects"][0]["id"]
        couleurs.garantir_couleurs_uniques(etat["subjects"])
        etat["setupDone"] = True
        etat["rescueDismissed"] = False
        resultat["message"] = "Espace configure."
        return resultat

    if action == "importer_etat":
        data = params.get("data")
        if not isinstance(data, dict) or not data.get("subjects"):
            raise ErreurAction("Fichier JSON non reconnu.", "error")
        nouveau = normaliser_etat(data)
        nouveau["setupDone"] = True
        _remplacer_etat(etat, nouveau)
        couleurs.garantir_couleurs_uniques(etat["subjects"])
        resultat["message"] = "Sauvegarde importee."
        return resultat

    if action == "tache_ajouter":
        titre = (params.get("title") or "").strip()
        if not titre:
            return resultat
        _liste_taches(etat, params["date"]).append(
            {
                "id": nouvel_id("task_"),
                "subjectId": params["subjectId"],
                "title": titre,
                "detail": "",
                "duration": int(params.get("duration") or 45),
                "done": False,
            }
        )
        resultat["message"] = "Seance ajoutee au planning."
        return resultat

    if action == "tache_basculer":
        for tache in _liste_taches(etat, params["date"]):
            if tache["id"] == params["id"]:
                tache["done"] = not tache["done"]
        return resultat

    if action == "tache_enregistrer":
        for tache in _liste_taches(etat, params["date"]):
            if tache["id"] == params["id"]:
                if params.get("subjectId"):
                    tache["subjectId"] = params["subjectId"]
                if (params.get("title") or "").strip():
                    tache["title"] = params["title"].strip()
                tache["duration"] = int(params.get("duration") or 45)
        resultat["message"] = "Seance mise a jour."
        return resultat

    if action == "tache_decaler":
        liste = _liste_taches(etat, params["date"])
        index = next((i for i, t in enumerate(liste) if t["id"] == params["id"]), None)
        if index is None:
            return resultat
        tache = liste.pop(index)
        jour_cible = planification.parser_iso(params["date"]) + datetime.timedelta(
            days=int(params.get("delta", 0))
        )
        _liste_taches(etat, planification.date_iso(jour_cible)).append(tache)
        resultat.update(
            message=f"Seance deplacee au {jour_cible.day} {MOIS_COURTS_FR[jour_cible.month - 1]}.",
            kind="info",
        )
        return resultat

    if action == "tache_supprimer":
        etat["studyPlan"][params["date"]] = [
            t for t in _liste_taches(etat, params["date"]) if t["id"] != params["id"]
        ]
        resultat.update(message="Seance retiree.", kind="info")
        return resultat

    if action == "jour_vider":
        if _liste_taches(etat, params["date"]):
            etat["studyPlan"][params["date"]] = []
            resultat.update(message="Journee videe.", kind="info")
        return resultat

    if action == "generer_semaine":
        analyse = analyse_module.analyser(etat)
        bilan = planification.generer_semaine(etat, analyse["forecasts"], params["date"])
        if bilan:
            resultat["extra"] = bilan
            resultat["message"] = "Programme hebdomadaire genere selon tes priorites."
        return resultat

    if action == "whatif_appliquer":
        simulations = params.get("simulations") or {}
        for matiere in etat["subjects"]:
            simulation = simulations.get(matiere["id"])
            if not simulation:
                continue
            valeurs = {
                cle: (float(valeur) if valeur is not None else None)
                for cle, valeur in simulation.items()
            }
            moyenne = moteur_c.evaluer_formule(etat["formulaTokens"], valeurs, etat)
            if moyenne is not None:
                matiere["customTarget"] = round(float(moyenne), 2)
        resultat["message"] = "Nouvelles cibles par matiere appliquees."
        resultat["extra"] = {"onglet": "forecasts"}
        return resultat

    raise ErreurAction(f"Action inconnue : {action}", "error")


# ---------------------------------------------------------------------------
# What-If : valeurs de depart et evaluation des scenarios (Python uniquement)
# ---------------------------------------------------------------------------
def simulations_initiales(etat, analyse):
    cles = analyse["parametres"]["devoirs"] + analyse["parametres"]["extras"]
    simulations = {}
    actuels = {}
    for prevision in analyse["forecasts"]:
        entree = {
            "interro": round(
                float(
                    prevision["interroAvg"]
                    if prevision["interroAvg"] is not None
                    else prevision["targetInterro"]
                ),
                2,
            )
        }
        actuel = {"interro": prevision["interroAvg"]}
        for cle in cles:
            existante = prevision["evalMap"].get(cle, {}).get("value")
            suggeree = prevision["evalTargets"].get(cle, {}).get("target", 14)
            entree[cle] = round(float(existante if existante is not None else suggeree), 2)
            actuel[cle] = existante
        simulations[prevision["id"]] = entree
        actuels[prevision["id"]] = actuel
    return simulations, actuels


def evaluer_simulations(etat, simulations):
    scores = {}
    somme = 0.0
    poids_total = 0.0
    for matiere in etat["subjects"]:
        simulation = simulations.get(matiere["id"]) or {"interro": 14, "devoir1": 14, "devoir2": 14}
        valeurs = {
            cle: (float(valeur) if valeur is not None else None)
            for cle, valeur in simulation.items()
        }
        moyenne = moteur_c.evaluer_formule(etat["formulaTokens"], valeurs, etat)
        if moyenne is None:
            moyenne = 14.0
        scores[matiere["id"]] = float(moyenne)
        somme += float(moyenne) * float(matiere["weight"])
        poids_total += float(matiere["weight"])
    generale = somme / poids_total if poids_total else 0.0
    return {
        "scores": scores,
        "moyenneGenerale": generale,
        "ecart": generale - float(etat["targetAverage"]),
    }
