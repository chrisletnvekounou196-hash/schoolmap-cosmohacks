# English
# SchoolMap — Cosmo Hacks 2026

**SchoolMap** is a web application that helps students (middle school, high school, and university) track and manage their academic averages: grade entry, automatic subject and overall GPA calculations, customizable formulas, target goals, exact per-assessment forecasts, a What-If simulator, and a study planner.

Built for **Cosmo Hacks 2026** (December 19, 2026 – January 18, 2027), theme *"Tech for Student and Community Life"*.

## The Problem

Many students only discover their overall average at the end of a term, without knowing which grades counted or what score they need on the next assessment to hit a goal. SchoolMap makes this math transparent and immediate: as soon as a grade is entered, the standalone subject average, its **weighted value** (average × coefficient), and the overall average update, while forecasts show the exact score needed on each missing assessment.

## Who It's For

- Middle and high school students (organized by trimester or semester).
- University students tracking modules and anticipating required grades.
- Anyone who wants to test scenarios ("what if…") safely.

## Features

- **FR/EN language selection on first launch**, switchable anytime via the globe button.
- **3-step onboarding wizard**: grading method and term structure (trimester/semester), subjects and coefficients with unique colors, target GPA, and initial grades.
- **Dashboard**: status indicator (ahead / on track / catching up), KPIs for current average, target, gap, and next target score, grade-by-grade progression curve and current-vs-target bars by subject (Chart.js), upcoming priority assessments, and rescue mode when a target becomes mathematically impossible.
- **Subject forecasts**: exact score needed on each missing assessment, solved via bisection on the user's formula; 18/20 cap on coursework/assignments for French, History-Geography, Philosophy, and PE, with surplus overflow redistributed to other subjects.
- **Per-subject grade entry**: unlimited quizzes, assignments, and a single exam grade; subject card showing standalone average and **weighted value side by side**, plus deletable grade entries.
- **Global overview**: color-coded headers and badges for each subject.
- **Study planner**: interactive week/month calendar, checkable, movable, and editable sessions, streak counter, and automatic weekly schedule generation based on priorities.
- **What-If simulator**: per-subject sliders to test scenarios and apply results as new targets.
- **Formulas & subjects**: three modes — default model `((Quiz + Assignment 1) / 2 + Assignment 2) / 2`, exam-weighted `Quiz × 0.4 + Exam × 0.6`, or a custom block-built formula with live preview. A **validated** formula stays active ("Active formula" status shown, unsaved draft protection); switching tabs or reloading the page does not clear it.
- **Terms**: trimester (T1–T3) or semester (S1–S2); grades from other terms are kept but excluded from the active term's calculations.
- **JSON export/import** of data, sample dataset loading with automatic backup and restore support.
- **Per-visitor sessions**: each browser keeps its own isolated data.

## Run Locally

Prerequisites: Python 3.10+ (no external dependencies). Optional: a C compiler (`gcc`) to build the native core — without it, a Python fallback using the same algorithm takes over.

```bash
git clone [https://github.com/chrisletnvekounou196-hash/schoolmap-cosmohacks.git](https://github.com/chrisletnvekounou196-hash/schoolmap-cosmohacks.git)
cd schoolmap-cosmohacks
python serveur.py

```

Then open http://127.0.0.1:5173 in your browser.

Custom port: `PORT=8080 python serveur.py`. Remote host: `HOTE=0.0.0.0 PORT=8080 python serveur.py`.

To (re)compile the C core: `c\build_c.bat` (produces `c\core.dll` and `c\moteur_cli.exe`).

## Tests

```bash
python -m unittest tests.test_moteur

```

18 tests cover the Python parser and C core, formula evaluation, full analysis (sample average, 18/20 cap, forecasts), and actions (grades, terms, isolated sessions, backup before sample load, weekly generation, What-If).

## Architecture

```text
app/
  formules.py      Formula tokens, labels, trimester/semester periods
  moteur_c.py      Bridge to the C core (DLL/exe) + Python fallback parser
  etat.py          Session state: subjects, grades, file persistence
  analyse.py       Averages, score solving, forecasts, rescue mode
  actions.py       Application actions returned to the browser
  couleurs.py      Unique color per subject
  planification.py Study sessions and schedule generation
serveur.py         HTTP server (standard library), cookie-based sessions
c/
  noyau.c / .h     Recursive parser + bisection solver (no eval)
  moteur_cli.c     Relay program for 64-bit Python / 32-bit gcc
web/
  index.html       Single page, Tailwind + Chart.js + Lucide via CDN
  js/              UI modules: dashboard, forecasts, entry, global overview,
                   calendar, What-If, formulas, settings, wizard, FR/EN translations
tests/
  test_moteur.py   Unit tests for the engine and actions

```

Session data is stored in `donnees/sessions/` (ignored by Git).

## Deployment

The project can be deployed on [Render](https://render.com): see `render.yaml` (empty build, start command `python serveur.py`, `PORT`/`HOTE` provided by the platform). Without a C compiler on the platform, the Python fallback produces the same results.

## Deployment and Access

* **Public repository**: source code, tests, and documentation are available in this public GitHub repository for Cosmo Hacks evaluation.
* **Local execution (primary path)**: runs locally with Python 3.10+ and no required external dependencies (`python serveur.py`).
* **Render link (optional)**: a Render deployment (`render.yaml`) can be included as a bonus, but is not required to test or judge the project; the 2–3 minute demo video remains the primary reference.

## Credits

Cosmo Hacks 2026 Team:

* **N'VEKOUNOU Chrislet**
* **AGUEH Chrispel**

AI assistance used during development is documented in [`AI_USAGE.md`](AI_USAGE.md).

```

```
# Français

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

## Déploiement et accès 

- **Dépôt public :** le code source, les tests et la documentation sont disponibles dans ce dépôt GitHub public pour l'évaluation Cosmo Hacks.
- **Exécution locale (voie principale) :** le projet fonctionne en local avec Python 3.10+ sans dépendance externe obligatoire (`python serveur.py`).
- **Lien Render (optionnel) :** un déploiement Render (`render.yaml`) peut être ajouté en complément, mais il n'est pas requis pour tester ou juger le projet ; la vidéo démo de 2–3 minutes reste la référence principale.

## Crédits

Équipe Cosmo Hacks 2026 :

- **N'VEKOUNOU Chrislet**
- **AGUEH Chrispel**

L'assistance de l'IA utilisée pendant le développement est documentée dans [`AI_USAGE.md`](AI_USAGE.md).
