# AI Usage Disclosure — SchoolMap (Cosmo Hacks 2026)

In accordance with Cosmo Hacks transparency guidelines, this document outlines how artificial intelligence was used in **SchoolMap**. AI assistance is permitted under the event rules, and we document its role credibly, accurately, and in alignment with our repository history.

## Summary

AI was used as a targeted development assistant—primarily for UI/JavaScript drafts, layout variants, debugging leads, and documentation formatting. Product architecture, core calculation rules, system integration, testing, and final validation remained under the team's direct control.

## What the Team Built and Validated

- **Product & domain rules**: problem framing, target users, default formula adapted to missing grades, exam-weighted mode, weighted value (average × coefficient), 18/20 coursework cap with overflow redistribution for French/History-Geography/Philosophy/PE, and rescue mode.
- **Backend, C core & tests**: Python HTTP server (`serveur.py`), state/persistence (`etat.py`), analysis and bisection solving (`analyse.py`), C core bridge and Python fallback (`moteur_c.py`, `noyau.c`, `moteur_cli.c`), and the `unittest` suite (18 tests).
- **UI integration & QA**: wiring screens, enforcing active formula persistence and unsaved-draft protection, displaying standalone average alongside weighted value, manual browser testing, regression fixes, and commit-by-commit reconstruction during the official hackathon window.
- **Demo & Q&A**: script, 2–3 minute screen-recorded walkthrough with voiceover, and technical explanations in English.

## Role of AI

- **JavaScript & UI**: drafting component skeletons, Tailwind/Chart.js layout suggestions, and FR/EN copy refinements, subsequently reviewed, adapted, and integrated by the team.
- **C & Python**: focused code reviews, edge-case checks, and debugging suggestions.
- **Documentation**: structuring and proofreading `README.md` and this disclosure.

## Team Commitment

Every team member can explain the system architecture, the Python + C core (with Python fallback) execution path, and the purpose of each module during live judging. All commits in this public repository were produced during Cosmo Hacks 2026 (December 19, 2026 – January 18, 2027).
```


```

# Déclaration d'utilisation de l'IA — SchoolMap (Cosmo Hacks 2026)

Conformément aux règles de transparence de Cosmo Hacks, ce document précise comment l'intelligence artificielle a été utilisée dans **SchoolMap**. L'assistance par IA est autorisée par l'événement ; nous documentons ici son rôle de façon crédible, vérifiable et cohérente avec l'historique du dépôt.

## Résumé

L'IA a été utilisée comme assistant de développement ciblé — surtout pour des brouillons d'interface/JavaScript, des variantes de mise en page, des pistes de débogage et la mise en forme documentaire. L'architecture produit, les règles de calcul, l'intégration, les tests et la validation finale sont restés sous la responsabilité directe de l'équipe.

## Ce que l'équipe a développé et validé

- **Produit et règles métier** : cadrage du problème, publics cibles, formule par défaut adaptée aux notes manquantes, pondération examen, valeur coefficientée (moyenne × coefficient), plafond 18/20 sur les devoirs de Français/Histoire-Géographie/Philosophie/EPS avec report du surplus, et mode sauvetage.
- **Backend, noyau C et tests** : serveur HTTP Python (`serveur.py`), gestion d'état et persistance (`etat.py`), analyse et résolution par dichotomie (`analyse.py`), pont vers le noyau C et repli Python (`moteur_c.py`, `noyau.c`, `moteur_cli.c`), et suite `unittest` (18 tests).
- **Intégration UI et recette** : câblage des écrans, persistance de la formule active et protection des brouillons non enregistrés, affichage côte à côte de la moyenne isolée et de la valeur coefficientée, tests manuels dans le navigateur, corrections de régressions et reconstruction commit par commit pendant la fenêtre officielle.
- **Démo et oral** : scénario, vidéo de démonstration (2–3 minutes, capture d'écran et voix off) et explications techniques en anglais.

## Rôle de l'IA

- **JavaScript et UI** : brouillons de composants, propositions de mise en page Tailwind/Chart.js et reformulations FR/EN, ensuite relues, adaptées et intégrées par l'équipe.
- **C et Python** : relectures ciblées, vérification de cas limites et pistes de débogage.
- **Documentation** : aide à la structuration et à la relecture du `README.md` et de cette déclaration.

## Engagement de l'équipe

Chaque membre sait expliquer l'architecture, le chemin d'exécution Python + noyau C (avec repli Python) et le rôle de chaque module devant le jury. Tous les commits de ce dépôt public ont été réalisés pendant Cosmo Hacks 2026 (19 décembre 2026 – 18 janvier 2027).