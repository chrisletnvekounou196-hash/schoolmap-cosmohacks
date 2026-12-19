"""Analyse d'un état : moyennes par matière, moyenne générale,
objectifs et note nécessaire pour les atteindre."""

from app import etat as etat_module
from app import formules


def statistiques_matiere(etat, matiere_id, tokens=None):
    """Moyenne isolée d'une matière pour la période active.

    `tokens` permet de tester une formule sans l'enregistrer (aperçu).
    """
    notes = [
        n for n in etat["grades"]
        if n["subjectId"] == matiere_id
        and etat_module.note_dans_periode_active(n, etat)
    ]
    interrogations = [n for n in notes if n["type"] == "interro"]
    if interrogations:
        moyenne_interro = sum(float(n["value"]) for n in interrogations) / len(interrogations)
    else:
        moyenne_interro = None

    cles = list(formules.variables_formule(etat))
    if "interro" not in cles:
        cles.append("interro")

    carte_evaluations = {}
    for cle in cles:
        if cle == "interro":
            carte_evaluations[cle] = {"value": moyenne_interro, "recordId": None}
        else:
            trouvee = next((n for n in notes if n["type"] == cle), None)
            if trouvee is None:
                carte_evaluations[cle] = {"value": None, "recordId": None}
            else:
                carte_evaluations[cle] = {
                    "value": float(trouvee["value"]),
                    "recordId": trouvee["id"],
                }

    coefficients = {s["id"]: s["weight"] for s in etat["subjects"]}

    moyenne = None
    erreur = None
    try:
        moyenne = formules.calculer_formule(
            tokens if tokens is not None else (etat.get("formulaTokens") or []),
            carte_evaluations, coefficients)
    except ValueError as exc:
        erreur = str(exc)

    coefficient_matiere = next(
        (s["weight"] for s in etat["subjects"] if s["id"] == matiere_id), 0)

    return {
        "average": moyenne,
        "error": erreur,
        "interrogations": interrogations,
        "interroAvg": moyenne_interro,
        "evalMap": carte_evaluations,
        "notes": notes,
        "valeurCoefficientee": (
            moyenne * coefficient_matiere if moyenne is not None else None),
    }


def analyser_etat(etat, tokens=None):
    """Moyennes par matière + moyenne générale pour la période active."""
    stats = {}
    total_points = 0.0
    total_coefficients = 0

    for matiere in etat["subjects"]:
        st = statistiques_matiere(etat, matiere["id"], tokens=tokens)
        stats[matiere["id"]] = st
        if st["average"] is not None:
            total_points += st["average"] * matiere["weight"]
            total_coefficients += matiere["weight"]

    moyenne_generale = (
        total_points / total_coefficients if total_coefficients else None)

    return {
        "periodeActive": etat.get("periodeActive"),
        "organisation": etat.get("organisation"),
        "statsParMatiere": stats,
        "moyenneGenerale": moyenne_generale,
        "parametres": etat.get("parametres", {}),
    }


def besoin_pour_objectif(etat, matiere_id, objectif):
    """Écart entre la moyenne actuelle et l'objectif fixé pour la matière."""
    if objectif is None:
        return None
    st = statistiques_matiere(etat, matiere_id)
    if st["average"] is None:
        return {"moyenneActuelle": None, "objectif": objectif, "ecart": None}
    return {
        "moyenneActuelle": st["average"],
        "objectif": objectif,
        "ecart": objectif - st["average"],
    }
