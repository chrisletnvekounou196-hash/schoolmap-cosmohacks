# SchoolMap — Cosmo Hacks 2026

**SchoolMap** est une application web qui aide les élèves (collège, lycée, étudiants) à suivre et piloter leurs moyennes scolaires : saisie des notes, calcul automatique des moyennes par matière et de la moyenne générale, formules personnalisables, objectifs, prévisions exactes par épreuve, simulateur What-If et planificateur de révisions.

Projet réalisé pour **Cosmo Hacks 2026** (19 décembre 2026 – 18 janvier 2027), thème *« Tech pour la vie étudiante et communautaire »*.

## Le problème

Beaucoup d'élèves découvrent leur moyenne générale seulement à la fin du trimestre, sans savoir quelles notes ont compté, ni quelle note viser à la prochaine évaluation pour atteindre un objectif. SchoolMap rend ce calcul transparent et immédiat : dès qu'une note est saisie, la moyenne isolée de la matière, sa **valeur coefficientée** (moyenne × coefficient) et la moyenne générale sont mises à jour, et les prévisions indiquent la note exacte à viser sur chaque épreuve manquante.

## Pour qui ?

- Élèves de collège et lycée (organisation par trimestre ou par semestre).
- Étudiants qui veulent suivre leurs modules et anticiper les notes nécessaires.
- Toute personne souhaitant tester des scénarios (« que se passerait-il si… ») sans risque.

## Fonctionnalités

- **Choix de langue FR/EN au premier lancement**, modifiable ensuite via le bouton globe.
- **Assistant de démarrage en 3 étapes** : méthode de calcul et organisation (trimestre/semestre), matières et coefficients avec couleurs uniques, objectif général et premières notes.
- **Tableau de bord** : point de situation (en avance / tout près / à rattraper), KPI moyenne actuelle / objectif / écart / note à viser ensuite, courbe d'évolution note après note et barres actuel vs cible par matière (Chart.js), prochaines épreuves prioritaires, mode sauvetage quand l'objectif devient mathématiquement impossible.
- **Prévisions par matière** : note exacte à viser sur chaque épreuve manquante, résolue par dichotomie sur la formule de l'utilisateur ; plafond 18/20 sur les devoirs de Français, Histoire-Géographie, Philosophie et EPS, avec report du surplus sur les autres matières.
- **Saisie par matière** : interrogations en nombre libre, devoirs et examen (1 note max) ; carte de la matière avec moyenne isolée et **valeur coefficientée côte à côte**, liste des notes supprimables.
- **Aperçu global** : en-têtes et badges colorés de chaque matière.
- **Révisions** : calendrier semaine/mois interactif, séances cochables, déplaçables et modifiables, compteur de régularité (streak), génération automatique d'un programme hebdomadaire selon les priorités.
- **What-If** : curseurs par matière pour simuler des scénarios et appliquer les résultats comme nouvelles cibles.
- **Formule et matières** : trois méthodes — modèle par défaut `((Interro + Devoir 1) / 2 + Devoir 2) / 2`, pondération/examen `Interro × 0,4 + Examen × 0,6`, ou formule personnalisée composée bloc par bloc, avec aperçu en direct. Une formule **validée** reste définitivement active (statut « Formule active » affiché, protection du brouillon non enregistré) ; changer d'onglet ou recharger la page ne la fait pas disparaître.
- **Périodes** : trimestre (T1–T3) ou semestre (S1–S2) ; les notes des autres périodes sont conservées mais ignorées par les calculs de la période affichée.
- **Export/import JSON** des données, chargement d'un exemple avec sauvegarde automatique et restauration possible.
- **Sessions par visiteur** : chaque navigateur a ses propres données, isolées des autres.

## Lancer le projet en local

Prérequis : Python 3.10+ (aucune dépendance externe). Optionnel : un compilateur C (gcc) pour construire le noyau natif — sans lui, un repli Python au même algorithme prend le relais.

```bash
git clone https://github.com/chrisletnvekounou196-hash/schoolmap-cosmohacks.git
cd schoolmap-cosmohacks
python serveur.py
```

Puis ouvrez http://127.0.0.1:5173 dans votre navigateur.

Sur un autre port : `PORT=8080 python serveur.py`. Sur une machine distante : `HOTE=0.0.0.0 PORT=8080 python serveur.py`.

Pour (re)compiler le noyau C : `c\build_c.bat` (produit `c\core.dll` et `c\moteur_cli.exe`).

## Tests

```bash
python -m unittest tests.test_moteur
```

18 tests couvrent le parseur Python et le noyau C, l'évaluation des formules, l'analyse complète (moyenne de l'exemple, plafond 18/20, prévisions), les actions (notes, périodes, sessions isolées, sauvegarde avant exemple, génération de semaine, What-If).

## Architecture

```
app/
  formules.py      Jetons de formule, libellés, périodes trimestre/semestre
  moteur_c.py      Pont vers le noyau C (DLL/exe) + parseur Python de repli
  etat.py          État d'une session : matières, notes, persistance fichier
  analyse.py       Moyennes, résolutions de notes, prévisions, sauvetage
  actions.py       Actions applicatives renvoyées au navigateur
  couleurs.py      Couleur unique par matière
  planification.py Séances de révision et génération de programme
serveur.py         Serveur HTTP (bibliothèque standard), sessions par cookie
c/
  noyau.c / .h     Parseur récursif + solveur par dichotomie (sans eval)
  moteur_cli.c     Programme relais pour Python 64 bits / gcc 32 bits
web/
  index.html       Page unique, Tailwind + Chart.js + Lucide via CDN
  js/              Modules d'affichage : tableau de bord, prévisions, saisie,
                   aperçu global, calendrier, What-If, formule, réglages,
                   assistant, traductions FR/EN
tests/
  test_moteur.py   Tests unitaires du moteur et des actions
```

Les données de chaque session sont conservées dans `donnees/sessions/` (ignoré par Git).

## Déploiement

Le projet se déploie sur [Render](https://render.com) : voir `render.yaml` (build vide, start `python serveur.py`, `PORT`/`HOTE` fournis par la plateforme). Sans compilateur C sur la plateforme, le repli Python assure les mêmes résultats.

## Crédits

Équipe Cosmo Hacks 2026 :

- **N'VEKOUNOU Chrislet**
- **AGUEH Chrispel**

L'assistance de l'IA utilisée pendant le développement est documentée dans [`AI_USAGE.md`](AI_USAGE.md).
