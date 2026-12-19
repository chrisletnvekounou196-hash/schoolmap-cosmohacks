"""Actions applicatives : chaque action modifie l'état d'une session
et retourne l'état complet (le serveur recalcule l'analyse ensuite)."""

import copy
from datetime import date, timedelta

from app import etat as etat_module
from app import formules


def _nom_matiere(etat, matiere_id):
    for matiere in etat["subjects"]:
        if matiere["id"] == matiere_id:
            return matiere["name"]
    return "Matiere"


def appliquer_action(etat, action, donnees):
    """Applique une action à l'état. Retourne un message (ou None)."""
    donnees = donnees or {}
    message = None

    if action == "charger-exemple":
        exemple = etat_module.etat_exemple()
        exemple["langue"] = etat.get("langue", "fr")
        etat.clear()
        etat.update(exemple)
        message = "Exemple charge"

    elif action == "reinitialiser":
        langue = etat.get("langue", "fr")
        etat.clear()
        etat.update(etat_module.etat_vierge())
        etat["langue"] = langue

    elif action == "definir-langue":
        langue = donnees.get("langue")
        if langue in ("fr", "en"):
            etat["langue"] = langue

    elif action == "choisir-organisation":
        organisation = donnees.get("organisation")
        if organisation in ("trimestre", "semestre"):
            ancienne = etat.get("periodeActive")
            etat["organisation"] = organisation
            etat["periodeActive"] = formules.convertir_periode(ancienne, organisation)
            etat["paramsConfigures"] = True

    elif action == "changer-periode":
        periode = donnees.get("periode")
        if periode in formules.periodes(etat.get("organisation")):
            etat["periodeActive"] = periode

    elif action == "ajouter-matiere":
        nom = (donnees.get("nom") or "").strip()
        coefficient = donnees.get("coefficient")
        if nom and coefficient is not None:
            etat_module.ajouter_matiere(etat, nom, int(coefficient))
            message = "Matiere ajoutee"

    elif action == "supprimer-matiere":
        matiere_id = donnees.get("matiereId")
        if matiere_id:
            etat_module.supprimer_matiere(etat, matiere_id)
            etat.get("objectifs", {}).pop(matiere_id, None)
            message = "Matiere supprimee"

    elif action == "selectionner-matiere":
        matiere_id = donnees.get("matiereId")
        if matiere_id:
            etat_module.definir_matiere_selectionnee(etat, matiere_id)

    elif action == "ajouter-note":
        matiere_id = donnees.get("matiereId")
        type_epreuve = donnees.get("type")
        valeur = donnees.get("valeur")
        if matiere_id and type_epreuve and valeur is not None:
            etat_module.inserer_ou_remplacer_note(
                etat, matiere_id, type_epreuve, float(valeur))
            message = "Note enregistree"

    elif action == "supprimer-note":
        note_id = donnees.get("noteId")
        if note_id:
            etat_module.supprimer_note(etat, note_id)
            message = "Note supprimee"

    elif action == "definir-objectif":
        matiere_id = donnees.get("matiereId")
        valeur = donnees.get("valeur")
        if matiere_id and valeur is not None:
            etat.setdefault("objectifs", {})[matiere_id] = float(valeur)
            message = "Objectif enregistre"

    elif action == "supprimer-objectif":
        matiere_id = donnees.get("matiereId")
        if matiere_id:
            etat.get("objectifs", {}).pop(matiere_id, None)

    elif action == "definir-formule":
        tokens = donnees.get("tokens")
        if tokens:
            etat["formulaTokens"] = copy.deepcopy(tokens)
            type_formule = formules.type_de_formule(tokens)
            etat["formulaPreset"] = (
                "default" if type_formule == "default"
                else "weighted" if type_formule == "weighted"
                else "custom")
            etat["isCustomFormula"] = type_formule != "default"
            message = "Formule enregistree"

    elif action == "ajouter-revision":
        matiere_id = donnees.get("matiereId")
        jour = donnees.get("date")
        if matiere_id and jour:
            etat.setdefault("planning", []).append({
                "id": etat_module.nouvel_id("r"),
                "subjectId": matiere_id,
                "date": jour,
                "heure": donnees.get("heure") or "18:00",
                "duree": int(donnees.get("duree") or 60),
                "sujet": (donnees.get("sujet") or "").strip(),
            })
            message = "Revision ajoutee"

    elif action == "supprimer-revision":
        revision_id = donnees.get("revisionId")
        if revision_id:
            etat["planning"] = [
                r for r in etat.get("planning", []) if r["id"] != revision_id]

    elif action == "generer-planning":
        matiere_id = donnees.get("matiereId")
        nb_seances = int(donnees.get("nbSeances") or 4)
        duree = int(donnees.get("duree") or 60)
        heure = donnees.get("heure") or "18:00"
        jours = donnees.get("jours") or [1, 3, 5]  # lun, mer, ven (0=lun.)
        debut_texte = donnees.get("dateDebut")
        try:
            debut = date.fromisoformat(debut_texte) if debut_texte \
                else date.today()
        except ValueError:
            debut = date.today()
        crees = 0
        jour = debut
        garde_fou = 0
        while crees < nb_seances and garde_fou < 366:
            garde_fou += 1
            if jour.weekday() in jours:
                etat.setdefault("planning", []).append({
                    "id": etat_module.nouvel_id("r"),
                    "subjectId": matiere_id,
                    "date": jour.isoformat(),
                    "heure": heure,
                    "duree": duree,
                    "sujet": "",
                })
                crees += 1
            jour += timedelta(days=1)
        message = f"{crees} seance(s) generee(s)"

    elif action == "importer-etat":
        nouveau = donnees.get("etat")
        if nouveau and isinstance(nouveau, dict):
            normalise = etat_module.normaliser_etat(copy.deepcopy(nouveau))
            etat.clear()
            etat.update(normalise)
            message = "Donnees importees"

    return message
