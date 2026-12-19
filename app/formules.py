"""Calcul des moyennes : tokens de formule, périodes (trimestre/semestre)
et reconstruction d'une formule par défaut à partir des variables.

Un « token » est un dict décrivant un bloc de la formule :
    {"type": "var", "var": "devoir1"}
    {"type": "op",  "op": "+"}
    {"type": "num", "value": 2}
    {"type": "lp"} / {"type": "rp"}   parenthèses
    {"type": "coef", "value": "devoir1"}   coefficient associé à une variable
"""

import json


# ---------------------------------------------------------------------------
# Tokens génériques
# ---------------------------------------------------------------------------

def tok_var(cle):
    return {"type": "var", "var": cle}


def tok_op(op):
    return {"type": "op", "op": op}


def tok_num(valeur):
    return {"type": "num", "value": valeur}


def tok_ouvrante():
    return {"type": "lp"}


def tok_fermante():
    return {"type": "rp"}


def tok_coef(cle):
    return {"type": "coef", "value": cle}


# ---------------------------------------------------------------------------
# Formules de référence
# ---------------------------------------------------------------------------

def formule_defaut_tokens():
    """Modèle par défaut : (Interro + Devoir 1 + Devoir 2) / 3."""
    return [
        tok_ouvrante(),
        tok_var("interro"), tok_op("+"),
        tok_var("devoir1"), tok_op("+"),
        tok_var("devoir2"),
        tok_fermante(),
        tok_op("/"), tok_num(3),
    ]


def formule_ponderee_tokens():
    """Pondération / examen final :
    ((Interro + Devoir 1 + Devoir 2) / 3) * 0,6 + Examen * 0,4."""
    return [
        tok_ouvrante(),
        tok_ouvrante(),
        tok_var("interro"), tok_op("+"),
        tok_var("devoir1"), tok_op("+"),
        tok_var("devoir2"),
        tok_fermante(),
        tok_op("/"), tok_num(3),
        tok_fermante(),
        tok_op("*"), tok_num(0.6),
        tok_op("+"),
        tok_var("examen"), tok_op("*"), tok_num(0.4),
    ]


def formule_depart_personnalisee():
    """Point de départ proposé quand l'utilisateur crée sa formule."""
    return [
        tok_ouvrante(),
        tok_var("interro"), tok_op("+"),
        tok_var("devoir1"),
        tok_fermante(),
        tok_op("/"), tok_num(2),
    ]


# ---------------------------------------------------------------------------
# Variables utilisées par une formule
# ---------------------------------------------------------------------------

def variables_formule(etat):
    """Liste ordonnée des variables (devoirs, examens, extras) de l'état."""
    return (
        list(etat.get("parametres", {}).get("devoirs", []))
        + list(etat.get("parametres", {}).get("examens", []))
        + list(etat.get("parametres", {}).get("extras", []))
    )


def variables_detectees(tokens):
    """Variables réellement utilisées dans les blocs, dans l'ordre d'apparition."""
    vues = []
    for bloc in tokens or []:
        if bloc.get("type") == "var" and bloc.get("var") \
                and bloc["var"] not in vues:
            vues.append(bloc["var"])
    return vues


# ---------------------------------------------------------------------------
# Évaluation d'une formule
# ---------------------------------------------------------------------------

def _valeur_variable(cle, carte_evaluations, coefficients):
    entree = carte_evaluations.get(cle) or {}
    valeur = entree.get("value")
    if valeur is None:
        raise ValueError(f"note manquante: {cle}")
    return float(valeur)


def calculer_formule(tokens, carte_evaluations, coefficients):
    """Évalue les blocs : retourne un nombre, ou lève ValueError si la
    formule est inutilisable (note manquante, division par zéro, syntaxe)."""
    if not tokens:
        raise ValueError("formule vide")

    expression = []
    for bloc in tokens:
        type_bloc = bloc.get("type")
        if type_bloc == "var":
            expression.append(str(_valeur_variable(
                bloc.get("var"), carte_evaluations, coefficients)))
        elif type_bloc == "coef":
            coefficient = coefficients.get(bloc.get("value"))
            if coefficient is None:
                raise ValueError("coefficient introuvable")
            expression.append(str(float(coefficient)))
        elif type_bloc == "num":
            expression.append(str(float(bloc.get("value"))))
        elif type_bloc == "op":
            if bloc.get("op") not in ("+", "-", "*", "/"):
                raise ValueError("operateur invalide")
            expression.append(bloc["op"])
        elif type_bloc == "lp":
            expression.append("(")
        elif type_bloc == "rp":
            expression.append(")")
        else:
            raise ValueError("bloc inconnu")

    tester = " ".join(expression)
    if any(c not in "0123456789.+-*/() " for c in tester):
        raise ValueError("expression invalide")

    try:
        return float(eval(tester, {"__builtins__": {}}, {}))
    except ZeroDivisionError:
        raise ValueError("division par zero")
    except Exception:
        raise ValueError("formule invalide")


# ---------------------------------------------------------------------------
# Construction d'une formule équilibrée à partir des variables
# ---------------------------------------------------------------------------

def construire_formule_equilibree(clefs):
    """(Var1 + Var2 + ...) / N — ignore 'interro' (pilote sa propre moyenne).

    Retourne (tokens, utilisable) : utilisable=False si moins de 2 variables.
    """
    clefs_reelles = [c for c in clefs if c != "interro"]
    if len(clefs_reelles) < 2:
        return formule_defaut_tokens(), False

    tokens = [tok_ouvrante()]
    for i, cle in enumerate(clefs_reelles):
        if i:
            tokens.append(tok_op("+"))
        tokens.append(tok_var(cle))
    tokens.append(tok_fermante())
    tokens.append(tok_op("/"))
    tokens.append(tok_num(len(clefs_reelles)))
    return tokens, True


def reconstruire_depuis_defaut(etat):
    """Rebuild the default formula so it always reflects the current
    assessment variables (e.g. after adding a third devoir)."""
    tokens, _ = construire_formule_equilibree(variables_formule(etat))
    return tokens


def type_de_formule(tokens):
    """'default', 'weighted' ou 'custom', déduit des blocs eux-mêmes."""
    texte = json.dumps(tokens or [], sort_keys=True)
    if texte == json.dumps(formule_defaut_tokens(), sort_keys=True):
        return "default"
    if texte == json.dumps(formule_ponderee_tokens(), sort_keys=True):
        return "weighted"
    return "custom"


# ---------------------------------------------------------------------------
# Périodes : trimestre / semestre
# ---------------------------------------------------------------------------

def periodes(organisation):
    """Codes de périodes selon l'organisation (défaut : trimestre)."""
    return ["S1", "S2"] if organisation == "semestre" else ["T1", "T2", "T3"]


def premiere_periode(organisation):
    return periodes(organisation)[0]


def convertir_periode(code, vers_organisation):
    """Convertit un code de période vers l'organisation demandée.

    Trimestre -> semestre : T1 et T2 deviennent S1, T3 devient S2.
    Semestre -> trimestre : S1 devient T1, S2 devient T3.
    Code absent/invalide : première période de l'organisation cible.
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
