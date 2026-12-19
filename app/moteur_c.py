"""Appel du noyau C depuis Python, avec repli Python du meme algorithme.

Ordre de preference : core.dll via ctypes si elle est chargeable (compilateur
64 bits), sinon le petit executable moteur_cli.exe pilote en sous-processus
(compilateur 32 bits de cette machine), sinon le parseur Python ci-dessous.

Deux fonctions sont mathematiques et donc en C :
  - evaluer une expression (parseur recursif descendant, aucun eval)
  - resoudre par dichotomie la note inconnue '@' qui atteint la cible

Si la DLL est introuvable (autre machine sans compilation), le meme parseur
et le meme solveur, reecrits en Python ci-dessous, prennent le relais :
le resultat est identique, seule la vitesse change.
"""
import atexit
import ctypes
import math
import subprocess
import threading
from pathlib import Path

CHEMIN_DLL = Path(__file__).resolve().parent.parent / "c" / "core.dll"
CHEMIN_EXE = Path(__file__).resolve().parent.parent / "c" / "moteur_cli.exe"

_bibliotheque = None
_chargement_tente = False


def _charger():
    global _bibliotheque, _chargement_tente
    if _chargement_tente:
        return _bibliotheque
    _chargement_tente = True
    try:
        biblio = ctypes.CDLL(str(CHEMIN_DLL))
    except Exception:
        _bibliotheque = None
        return None
    biblio.evaluer_expression.argtypes = [ctypes.c_char_p]
    biblio.evaluer_expression.restype = ctypes.c_double
    biblio.evaluer_avec_inconnue.argtypes = [ctypes.c_char_p, ctypes.c_double]
    biblio.evaluer_avec_inconnue.restype = ctypes.c_double
    biblio.resoudre_dichotomie.argtypes = [ctypes.c_char_p, ctypes.c_double]
    biblio.resoudre_dichotomie.restype = ctypes.c_double
    _bibliotheque = biblio
    return biblio


def dll_disponible():
    return _charger() is not None


# ---------------------------------------------------------------------------
# Pont vers le programme C moteur_cli.exe (gcc 32 bits sur cette machine :
# la DLL 32 bits ne peut pas etre chargee par Python 64 bits, mais un
# executable 32 bits fonctionne. Meme code noyau.c dans les deux cas.)
# ---------------------------------------------------------------------------
_proces_cli = None
_verrou_cli = threading.Lock()


def _lancer_cli():
    global _proces_cli
    if _proces_cli is not None and _proces_cli.poll() is None:
        return _proces_cli
    if not CHEMIN_EXE.is_file():
        _proces_cli = None
        return None
    try:
        _proces_cli = subprocess.Popen(
            [str(CHEMIN_EXE)],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            text=True,
            bufsize=1,
        )
    except OSError:
        _proces_cli = None
        return None
    return _proces_cli


def _arreter_cli():
    if _proces_cli is not None:
        try:
            _proces_cli.stdin.close()
            _proces_cli.terminate()
        except Exception:
            pass


atexit.register(_arreter_cli)


def _demander_cli(mode, parametre, expression):
    """Envoie 'E<nombre> <expression>' ou 'S<nombre> <expression>', lit la reponse."""
    with _verrou_cli:
        processus = _lancer_cli()
        if processus is None:
            return None
        try:
            processus.stdin.write(f"{mode}{float(parametre):.17g} {expression}\n")
            processus.stdin.flush()
            ligne = processus.stdout.readline()
        except (BrokenPipeError, OSError, ValueError):
            _arreter_cli()
            return None
        if not ligne:
            _arreter_cli()
            return None
        try:
            return float(ligne.strip())
        except ValueError:
            return None


def moteur_c_disponible():
    """True si un moteur C (DLL ou executable) peut etre appele."""
    return dll_disponible() or CHEMIN_EXE.is_file()


# ---------------------------------------------------------------------------
# Repli Python : parseur descendant recursif, meme grammaire que le C.
#   expression := terme (('+'|'-') terme)*
#   terme      := facteur (('*'|'/') facteur)*
#   facteur    := nombre | '@' | '(' expression ')' | ('-'|'+') facteur
# ---------------------------------------------------------------------------
class _ErreurExpression(Exception):
    pass


class _ParseurPython:
    def __init__(self, texte, inconnue=0.0):
        self.texte = texte
        self.position = 0
        self.inconnue = inconnue

    def _sauter_espaces(self):
        while self.position < len(self.texte) and self.texte[self.position].isspace():
            self.position += 1

    def _caractere(self):
        self._sauter_espaces()
        if self.position >= len(self.texte):
            return ""
        return self.texte[self.position]

    def analyser_expression(self):
        valeur = self.analyser_terme()
        while True:
            caractere = self._caractere()
            if caractere not in ("+", "-"):
                return valeur
            self.position += 1
            droite = self.analyser_terme()
            valeur = valeur + droite if caractere == "+" else valeur - droite

    def analyser_terme(self):
        valeur = self.analyser_facteur()
        while True:
            caractere = self._caractere()
            if caractere not in ("*", "/"):
                return valeur
            self.position += 1
            droite = self.analyser_facteur()
            if caractere == "*":
                valeur = valeur * droite
            else:
                if droite == 0:
                    raise _ErreurExpression("division par zero")
                valeur = valeur / droite

    def analyser_facteur(self):
        caractere = self._caractere()
        if caractere == "":
            raise _ErreurExpression("fin inattendue")
        if caractere == "(":
            self.position += 1
            valeur = self.analyser_expression()
            if self._caractere() != ")":
                raise _ErreurExpression("parenthese fermante manquante")
            self.position += 1
            return valeur
        if caractere == "@":
            self.position += 1
            return self.inconnue
        if caractere == "-":
            self.position += 1
            return -self.analyser_facteur()
        if caractere == "+":
            self.position += 1
            return self.analyser_facteur()

        debut = self.position
        while self.position < len(self.texte) and (
            self.texte[self.position].isdigit() or self.texte[self.position] == "."
        ):
            self.position += 1
        if debut == self.position:
            raise _ErreurExpression("nombre attendu")
        return float(self.texte[debut:self.position])


def evaluer_chaine_python(expression, inconnue=0.0):
    try:
        parseur = _ParseurPython(expression, inconnue)
        valeur = parseur.analyser_expression()
        if parseur._caractere() != "":
            return None
        return valeur if math.isfinite(valeur) else None
    except Exception:
        return None


def evaluer_chaine(expression, inconnue=0.0):
    """Evalue une chaine numerique : DLL C, sinon executable C, sinon Python."""
    biblio = _charger()
    if biblio is not None:
        if inconnue:
            resultat = biblio.evaluer_avec_inconnue(expression.encode("utf-8"), float(inconnue))
        else:
            resultat = biblio.evaluer_expression(expression.encode("utf-8"))
        if math.isfinite(resultat):
            return float(resultat)
    resultat_cli = _demander_cli("E", inconnue, expression)
    if resultat_cli is not None and math.isfinite(resultat_cli):
        return float(resultat_cli)
    return evaluer_chaine_python(expression, inconnue)


# ---------------------------------------------------------------------------
# Jetons de formule -> expression numerique
# ---------------------------------------------------------------------------
def construire_expression(jetons, valeurs, inconnues=frozenset()):
    """Remplace chaque variable par sa valeur (ou '@' si inconnue a resoudre).

    Une variable sans valeur est remplacee par la moyenne provisoire des notes
    connues : c'est la regle historique de SchoolMap (version JS comprise).
    """
    connues = [float(v) for v in valeurs.values() if v is not None]
    if not connues and not inconnues:
        return None
    # Sans note connue, la moyenne provisoire ne sert qu'aux variables
    # eventuellement absentes de la liste des inconnues : 0 est un repli sur.
    moyenne_provisoire = sum(connues) / len(connues) if connues else 0.0

    morceaux = []
    for jeton in jetons:
        type_jeton = jeton.get("type")
        valeur = jeton.get("value")
        if type_jeton == "var":
            if valeur in inconnues:
                morceaux.append("@")
            else:
                nombre = valeurs.get(valeur)
                morceaux.append(repr(moyenne_provisoire if nombre is None else float(nombre)))
        elif type_jeton == "num":
            morceaux.append(repr(float(valeur)))
        elif type_jeton == "paren":
            morceaux.append(str(valeur))
        elif type_jeton == "op":
            operateurs = {"×": "*", "÷": "/"}
            if valeur in operateurs:
                morceaux.append(operateurs[valeur])
            elif valeur in ("+", "-", "*", "/"):
                morceaux.append(valeur)
            else:
                return None
        else:
            return None
    return " ".join(morceaux)


def _cas_defaut(valeurs):
    """Formule par defaut : ((interro + devoir1) / 2 + devoir2) / 2 adaptee
    aux notes manquantes. Retourne None si ce cas ne s'applique pas."""
    interro = valeurs.get("interro")
    devoir1 = valeurs.get("devoir1")
    devoir2 = valeurs.get("devoir2")
    a_interro = interro is not None
    a_devoir1 = devoir1 is not None
    a_devoir2 = devoir2 is not None
    if a_interro and a_devoir1 and a_devoir2:
        return ((interro + devoir1) / 2 + devoir2) / 2
    if a_interro and a_devoir1:
        return (interro + devoir1) / 2
    if a_interro and a_devoir2:
        return (interro + devoir2) / 2
    if a_interro:
        return float(interro)
    if a_devoir1 and a_devoir2:
        return (devoir1 + devoir2) / 2
    if a_devoir1:
        return float(devoir1)
    if a_devoir2:
        return float(devoir2)
    return None


def evaluer_formule(jetons, valeurs, etat):
    """Moyenne d'une matiere selon la formule active. None si rien n'est saisi."""
    connues = [v for v in valeurs.values() if v is not None]
    if not connues:
        return None

    if not etat.get("isCustomFormula") and etat.get("formulaPreset") == "default":
        cas = _cas_defaut(valeurs)
        if cas is not None:
            return cas

    expression = construire_expression(jetons, valeurs)
    if expression is None:
        return None
    resultat = evaluer_chaine(expression)
    if resultat is None:
        return None
    return max(0.0, min(20.0, resultat))


def resoudre_note(jetons, connues, manquantes, cible, etat):
    """Note exacte a viser sur les epreuves manquantes pour atteindre la cible.

    Priorite au solveur C (dichotomie sur l'expression codee), sinon au meme
    algorithme en Python.
    """
    if not manquantes:
        return float(cible)

    expression = construire_expression(jetons, connues, inconnues=set(manquantes))
    if expression is not None:
        biblio = _charger()
        if biblio is not None:
            resultat = biblio.resoudre_dichotomie(expression.encode("utf-8"), float(cible))
            if math.isfinite(resultat):
                return float(resultat)
        resultat_cli = _demander_cli("S", cible, expression)
        if resultat_cli is not None and math.isfinite(resultat_cli):
            return float(resultat_cli)

    def tester(candidat):
        copie = dict(connues)
        for cle in manquantes:
            copie[cle] = candidat
        return evaluer_formule(jetons, copie, etat)

    bas = tester(0.0)
    haut = tester(25.0)
    if bas is None or haut is None:
        return float(cible)
    if haut < cible:
        gain = (haut - bas) / 25.0
        return float((cible - bas) / gain) if gain > 0.01 else 22.0
    if bas >= cible:
        return 0.0

    borne_basse, borne_haute = 0.0, 25.0
    for _ in range(32):
        milieu = (borne_basse + borne_haute) / 2
        valeur = tester(milieu)
        if valeur is not None and valeur < cible:
            borne_basse = milieu
        else:
            borne_haute = milieu
    return float((borne_basse + borne_haute) / 2)
