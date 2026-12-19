"""Formules de moyenne : modeles de jetons, etiquettes et variables dynamiques.

Une formule est une liste de jetons :
  {"type": "var",   "value": "interro"}   -> une variable (note)
  {"type": "op",    "value": "+"}         -> un operateur + - x (×) ÷
  {"type": "num",   "value": 2}           -> un nombre (ponderation)
  {"type": "paren", "value": "("}         -> une parenthese
"""
import copy
import unicodedata

ETIQUETTES_VARIABLES = {
    "interro": "Moy. Interrogations",
    "exam": "Examen",
    "tp": "TP / Projet",
}


def jetons_defaut():
    return [
        {"type": "paren", "value": "("},
        {"type": "paren", "value": "("},
        {"type": "var", "value": "interro"},
        {"type": "op", "value": "+"},
        {"type": "var", "value": "devoir1"},
        {"type": "paren", "value": ")"},
        {"type": "op", "value": "÷"},
        {"type": "num", "value": 2},
        {"type": "op", "value": "+"},
        {"type": "var", "value": "devoir2"},
        {"type": "paren", "value": ")"},
        {"type": "op", "value": "÷"},
        {"type": "num", "value": 2},
    ]


def jetons_ponderation():
    return [
        {"type": "var", "value": "interro"},
        {"type": "op", "value": "×"},
        {"type": "num", "value": 0.4},
        {"type": "op", "value": "+"},
        {"type": "var", "value": "exam"},
        {"type": "op", "value": "×"},
        {"type": "num", "value": 0.6},
    ]


def jetons_personnalises():
    return [
        {"type": "paren", "value": "("},
        {"type": "var", "value": "interro"},
        {"type": "op", "value": "+"},
        {"type": "var", "value": "devoir1"},
        {"type": "paren", "value": ")"},
        {"type": "op", "value": "÷"},
        {"type": "num", "value": 2},
    ]


def etiquette_variable(code):
    if code in ETIQUETTES_VARIABLES:
        return ETIQUETTES_VARIABLES[code]
    if isinstance(code, str) and code.startswith("devoir") and code[6:].isdigit():
        return "Devoir " + code[6:]
    return str(code)


def est_devoir(code):
    return isinstance(code, str) and code.startswith("devoir") and code[6:].isdigit()


def prochain_code_devoir(jetons):
    """Plus grand numero de devoir deja present dans la formule, + 1."""
    maximum = 0
    for jeton in jetons:
        if jeton.get("type") == "var" and est_devoir(jeton.get("value", "")):
            maximum = max(maximum, int(jeton["value"][6:]))
    return f"devoir{maximum + 1}"


def variables_formule(etat, jetons=None):
    """Toutes les cles d'evaluation connues : interro, devoir1, devoir2,
    les variables de la formule et celles presentes dans les notes saisies."""
    if jetons is None:
        jetons = etat["formulaTokens"]
    cles = {}
    for cle in ("interro", "devoir1", "devoir2"):
        cles[cle] = True
    for jeton in jetons:
        if jeton.get("type") == "var":
            cles[jeton["value"]] = True
    for note in etat["grades"]:
        if note["type"] != "interro":
            cles[note["type"]] = True
    return list(cles.keys())


def devoirs_seuls(etat, jetons=None):
    if jetons is None:
        jetons = etat["formulaTokens"]
    numeros = {1, 2}
    for jeton in jetons:
        if jeton.get("type") == "var" and est_devoir(jeton.get("value", "")):
            numeros.add(int(jeton["value"][6:]))
    for note in etat["grades"]:
        if est_devoir(note["type"]):
            numeros.add(int(note["type"][6:]))
    return [f"devoir{n}" for n in sorted(numeros)]


def evaluations_supplementaires(etat, jetons=None):
    """Variables autres qu'interro/devoirN : exam, tp, etc."""
    if jetons is None:
        jetons = etat["formulaTokens"]
    cles = {}
    for jeton in jetons:
        valeur = jeton.get("value")
        if jeton.get("type") == "var" and valeur != "interro" and not est_devoir(valeur or ""):
            cles[valeur] = True
    for note in etat["grades"]:
        if note["type"] != "interro" and not est_devoir(note["type"]):
            cles[note["type"]] = True
    return list(cles.keys())


def _normaliser_nom(nom):
    sans_accents = unicodedata.normalize("NFD", nom or "")
    sans_accents = "".join(c for c in sans_accents if not unicodedata.combining(c))
    return sans_accents.lower().strip()


def est_matiere_plafonnee(nom_matiere):
    """Devoirs plafonnes a 18/20 : Francais, Histoire-Geo, Philo, EPS."""
    nom = _normaliser_nom(nom_matiere)
    return (
        "francais" in nom
        or "histoire" in nom
        or "geographie" in nom
        or "philosophie" in nom
        or nom == "philo"
        or nom == "eps"
        or "education physique" in nom
    )


def periodes(organisation):
    """Codes de periodes selon l'organisation retenue (defaut : trimestre)."""
    return ["S1", "S2"] if organisation == "semestre" else ["T1", "T2", "T3"]


def premiere_periode(organisation):
    return periodes(organisation)[0]


def convertir_periode(code, vers_organisation):
    """Convertit un code de periode vers l'organisation demandee.

    Trimestre -> semestre : T1 et T2 deviennent S1, T3 devient S2.
    Semestre -> trimestre : S1 devient T1, S2 devient T3.
    Code absent/invalide : premiere periode de l'organisation cible.
    """
    cibles = periodes(vers_organisation)
    if code in cibles:
        return code
    correspondance = (
        {"T1": "S1", "T2": "S1", "T3": "S2"}
        if vers_organisation == "semestre"
        else {"S1": "T1", "S2": "T3"}
    )
    return correspondance.get(code, cibles[0])


def periode_de_note(note, etat):
    """Periode normalisee d'une note pour l'organisation de l'etat."""
    organisation = etat.get("organisation") if etat else "trimestre"
    return convertir_periode((note or {}).get("periode"), organisation)


def note_dans_periode_active(note, etat):
    """True si la note appartient a la periode active de l'etat."""
    organisation = (etat or {}).get("organisation")
    active = (etat or {}).get("periodeActive")
    if active not in periodes(organisation):
        active = premiere_periode(organisation)
    return periode_de_note(note, etat) == active


def cloner(valeur):
    return copy.deepcopy(valeur)
