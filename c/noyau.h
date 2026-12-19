#ifndef NOYAU_H
#define NOYAU_H

#ifdef _WIN32
    #ifdef NOYAU_CONSTRUIRE_DLL
        #define NOYAU_API __declspec(dllexport)
    #else
        #define NOYAU_API __declspec(dllimport)
    #endif
#else
    #define NOYAU_API
#endif

NOYAU_API double evaluer_expression(const char *expression);
NOYAU_API double evaluer_avec_inconnue(const char *expression, double inconnue);
NOYAU_API double resoudre_dichotomie(const char *expression, double cible);

#endif
