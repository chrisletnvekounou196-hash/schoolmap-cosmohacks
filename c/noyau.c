/*
 * noyau.c - Moteur de calcul de SchoolMap (version C)
 *
 * Deux responsabilites :
 *   1. evaluer une expression arithmetique (nombres, + - * / parentheses,
 *      et le caractere '@' qui designe la note inconnue a trouver)
 *      grace a un parseur descendant recursif, sans aucun "eval".
 *   2. resoudre par dichotomie la valeur de '@' qui donne la cible visee.
 *
 * En cas d'expression invalide, les fonctions renvoient NAN (not a number) :
 * Python peut alors utiliser son repli du meme algorithme.
 */
#define NOYAU_CONSTRUIRE_DLL
#include "noyau.h"

#include <ctype.h>
#include <math.h>
#include <stdlib.h>

typedef struct {
    const char *texte;
    int position;
    double inconnue;
    int erreur;
} Parseur;

static void sauter_espaces(Parseur *p) {
    while (p->texte[p->position] != '\0' && isspace((unsigned char)p->texte[p->position])) {
        p->position++;
    }
}

static double analyser_expression(Parseur *p);

static double analyser_facteur(Parseur *p) {
    sauter_espaces(p);
    char c = p->texte[p->position];

    if (c == '\0') {
        p->erreur = 1;
        return NAN;
    }
    if (c == '(') {
        p->position++;
        double valeur = analyser_expression(p);
        sauter_espaces(p);
        if (p->texte[p->position] != ')') {
            p->erreur = 1;
            return NAN;
        }
        p->position++;
        return valeur;
    }
    if (c == '@') {
        p->position++;
        return p->inconnue;
    }
    if (c == '-') {
        p->position++;
        return -analyser_facteur(p);
    }
    if (c == '+') {
        p->position++;
        return analyser_facteur(p);
    }

    char *fin = NULL;
    double valeur = strtod(p->texte + p->position, &fin);
    if (fin == p->texte + p->position) {
        p->erreur = 1;
        return NAN;
    }
    p->position += (int)(fin - (p->texte + p->position));
    return valeur;
}

static double analyser_terme(Parseur *p) {
    double valeur = analyser_facteur(p);
    while (!p->erreur) {
        sauter_espaces(p);
        char c = p->texte[p->position];
        if (c != '*' && c != '/') break;
        p->position++;
        double droite = analyser_facteur(p);
        if (c == '*') {
            valeur = valeur * droite;
        } else {
            if (droite == 0.0) {
                p->erreur = 1;
                return NAN;
            }
            valeur = valeur / droite;
        }
    }
    return valeur;
}

static double analyser_expression(Parseur *p) {
    double valeur = analyser_terme(p);
    while (!p->erreur) {
        sauter_espaces(p);
        char c = p->texte[p->position];
        if (c != '+' && c != '-') break;
        p->position++;
        double droite = analyser_terme(p);
        if (c == '+') {
            valeur = valeur + droite;
        } else {
            valeur = valeur - droite;
        }
    }
    return valeur;
}

NOYAU_API double evaluer_avec_inconnue(const char *expression, double inconnue) {
    if (expression == NULL) return NAN;
    Parseur p;
    p.texte = expression;
    p.position = 0;
    p.inconnue = inconnue;
    p.erreur = 0;

    double valeur = analyser_expression(&p);
    sauter_espaces(&p);
    if (p.erreur || p.texte[p.position] != '\0') return NAN;
    if (!isfinite(valeur)) return NAN;
    return valeur;
}

NOYAU_API double evaluer_expression(const char *expression) {
    return evaluer_avec_inconnue(expression, 0.0);
}

static double evaluer_borne(const char *expression, double inconnue) {
    double valeur = evaluer_avec_inconnue(expression, inconnue);
    if (!isfinite(valeur)) return valeur;
    if (valeur < 0.0) return 0.0;
    if (valeur > 20.0) return 20.0;
    return valeur;
}

NOYAU_API double resoudre_dichotomie(const char *expression, double cible) {
    if (expression == NULL) return NAN;

    /* Meme logique que la version JavaScript/Python d'origine :
       on teste la note 0 puis la note 25, puis 32 pas de dichotomie. */
    double low = evaluer_borne(expression, 0.0);
    double high = evaluer_borne(expression, 25.0);
    if (!isfinite(low) || !isfinite(high)) return NAN;

    if (high < cible) {
        double gain = (high - low) / 25.0;
        return gain > 0.01 ? (cible - low) / gain : 22.0;
    }
    if (low >= cible) return 0.0;

    double borne_basse = 0.0;
    double borne_haute = 25.0;
    for (int i = 0; i < 32; i++) {
        double milieu = (borne_basse + borne_haute) / 2.0;
        double valeur = evaluer_borne(expression, milieu);
        if (!isfinite(valeur)) return NAN;
        if (valeur < cible) {
            borne_basse = milieu;
        } else {
            borne_haute = milieu;
        }
    }
    return (borne_basse + borne_haute) / 2.0;
}
