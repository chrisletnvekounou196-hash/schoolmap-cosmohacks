/*
 * moteur_cli.c - Petit programme C qui expose le noyau aux requetes de Python.
 *
 * Protocole (une requete par ligne sur stdin, une reponse par ligne sur stdout) :
 *   E<inconnue> <expression>   -> evaluer_avec_inconnue(expression, inconnue)
 *   S<cible> <expression>      -> resoudre_dichotomie(expression, cible)
 *   Q                          -> quitter
 * Reponse : le nombre au format %.17g, ou NAN si l'expression est invalide.
 *
 * Pourquoi un .exe et pas seulement une .dll ?
 * Le gcc de cette machine est en 32 bits alors que Python est en 64 bits :
 * Windows refuse de charger une DLL 32 bits dans un processus 64 bits.
 * Un executable 32 bits, lui, fonctionne parfaitement sous Windows 64 bits.
 * Le code de calcul est exactement le meme (noyau.c) dans les deux cas.
 */
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

double evaluer_avec_inconnue(const char *expression, double inconnue);
double resoudre_dichotomie(const char *expression, double cible);

int main(void) {
    char ligne[8192];

    while (fgets(ligne, sizeof(ligne), stdin) != NULL) {
        char mode = ligne[0];
        if (mode == 'Q') break;
        if (mode != 'E' && mode != 'S') continue;

        char *reste = ligne + 1;
        char *fin_nombre = NULL;
        double parametre = strtod(reste, &fin_nombre);
        if (fin_nombre == reste) {
            printf("NAN\n");
            fflush(stdout);
            continue;
        }

        char *expression = fin_nombre;
        while (*expression == ' ' || *expression == '\t') expression++;
        expression[strcspn(expression, "\r\n")] = '\0';

        double resultat = (mode == 'E')
            ? evaluer_avec_inconnue(expression, parametre)
            : resoudre_dichotomie(expression, parametre);

        if (isnan(resultat)) {
            printf("NAN\n");
        } else {
            printf("%.17g\n", resultat);
        }
        fflush(stdout);
    }
    return 0;
}
