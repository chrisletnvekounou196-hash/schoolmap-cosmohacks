# SchoolMap — Cosmo Hacks 2026

**SchoolMap** est une application web qui aide les élèves (collège, lycée, étudiants) à suivre et piloter leurs moyennes scolaires : saisie des notes, calcul automatique des moyennes par matière et de la moyenne générale, formules personnalisables, objectifs, prévisions et planning de révisions.

Projet réalisé pour **Cosmo Hacks 2026** (19 décembre 2026 – 18 janvier 2027), thème *« Tech pour la vie étudiante et communautaire »*.

## Le problème

Beaucoup d'élèves découvrent leur moyenne générale seulement à la fin du trimestre, sans savoir quelles notes ont compté, ni quelle note viser à la prochaine évaluation pour atteindre un objectif. SchoolMap rend ce calcul transparent et immédiat : dès qu'une note est saisie, la moyenne de la matière, sa valeur coefficientée et la moyenne générale sont mises à jour.

## Pour qui ?

- Élèves de collège et lycée (trimestre ou semestre).
- Étudiants qui veulent suivre leurs modules et anticiper les notes nécessaires.
- Toute personne souhaitant tester des scénarios (« que se passerait-il si… ») sans risque.

## Fonctionnalités

- **Tableau de bord** : moyenne générale, objectif global, prochaine évaluation manquante, cartes par matière.
- **Saisie par matière** : interrogations (nombre libre), devoirs et examen ; moyenne isolée et **valeur coefficientée** (moyenne × coefficient) affichées côte à côte.
- **Formule et matières** : trois méthodes — modèle par défaut `(Interro + Devoir 1 + Devoir 2) / 3`, pondération/examen `((…) / 3) × 0,6 + Examen × 0,4`, ou formule personnalisée composée bloc par bloc. Une formule validée reste active, même après changement d'onglet ou rechargement de la page.
- **Périodes** : trimestre (T1–T3) ou semestre (S1–S2), avec conservation des notes des autres périodes.
- **Calendrier** : planning de révisions manuel ou généré automatiquement.
- **Graphiques** : moyennes par matière et répartition des points coefficientés.
- **Prévisions** : objectif par matière et écart restant.
- **Réglages** : ajout/suppression de matières, export/import JSON des données.
- **Langues** : français et anglais, choix au premier lancement.
- **Sessions par visiteur** : chaque personne a ses propres données, isolées des autres.

## Lancer le projet en local

Prérequis : Python 3.10+ (aucune dépendance externe).

```bash
git clone https://github.com/chrisletnvekounou196-hash/schoolmap-cosmohacks.git
cd schoolmap-cosmohacks
python serveur.py
```

Puis ouvrez http://127.0.0.1:5173 dans votre navigateur.

Sur un autre port : `PORT=8080 python serveur.py`. Sur une machine distante : `HOTE=0.0.0.0 PORT=8080 python serveur.py`.

## Tests

```bash
python -m unittest tests.test_moteur
```

14 tests couvrent le moteur de calcul : formules par défaut et pondérée, moyennes par matière et générale, valeur coefficientée, périodes, reconstruction de formule, remplacement de notes.

## Architecture

```
app/
  formules.py    Tokens de formule, évaluation, périodes trimestre/semestre
  etat.py        État d'une session : matières, notes, persistance fichier
  analyse.py     Moyennes par matière, moyenne générale, aperçus de formule
  actions.py     Actions applicatives (notes, formule, planning, import…)
serveur.py       Serveur HTTP (bibliothèque standard), sessions par cookie
web/
  index.html     Page unique, Tailwind via CDN
  js/            Modules : tableau de bord, saisie, formule, calendrier,
                 graphiques, prévisions, réglages, traductions
tests/
  test_moteur.py Tests unitaires du moteur de calcul
```

Les données de chaque session sont conservées dans `donnees/sessions/` (ignoré par Git).

## Déploiement

Le projet se déploie sur [Render](https://render.com) : build command vide, start command `python serveur.py`, avec les variables `PORT` et `HOTE` fournies par la plateforme. Voir `render.yaml`.

## Crédits

Équipe Cosmo Hacks 2026 :

- **N'VEKOUNOU Chrislet**
- **AGUEH Chrispel**

L'assistance de l'IA utilisée pendant le développement est documentée dans [`AI_USAGE.md`](AI_USAGE.md).
