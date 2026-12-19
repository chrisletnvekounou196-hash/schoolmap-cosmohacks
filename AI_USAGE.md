# Déclaration d'utilisation de l'IA — SchoolMap (Cosmo Hacks 2026)

Conformément aux règles de transparence de Cosmo Hacks, voici comment l'intelligence artificielle a été utilisée dans ce projet. L'IA est autorisée par l'événement ; nous documentons ici son rôle de façon crédible et vérifiable.

## Résumé

L'IA a principalement servi d'**outil de développement assisté** : génération et reformulation de code, surtout pour le **JavaScript et l'interface web**, avec un soutien ponctuel sur l'architecture, la revue de code et la mise en forme de la documentation. Toute la conception fonctionnelle (choix des fonctionnalités, règles de calcul, parcours utilisateur) et toutes les décisions produit sont le fait de l'équipe.

## Ce que l'IA a fait concrètement

- **Code JavaScript et interface (rôle principal)** : proposition de modules pour le tableau de bord, la saisie des notes, l'éditeur de formule par blocs, le calendrier, les graphiques, les prévisions et les réglages ; mise en forme Tailwind ; dictionnaire de traductions FR/EN et logique d'affichage bilingue.
- **Python (soutien secondaire)** : relecture et suggestions sur le moteur de calcul (`app/formules.py`, `app/analyse.py`), la normalisation des périodes trimestre/semestre et la structure des tests unitaires.
- **Structure et documentation** : aide à structurer le dépôt, rédaction assistée du `README.md` et de ce fichier, reformulation de messages d'interface.

## Ce que l'équipe a fait elle-même

- Définition du problème, des utilisateurs cibles et du périmètre fonctionnel.
- Choix des règles de calcul (formule par défaut, pondération 60/40, valeur coefficientée = moyenne × coefficient, moyenne générale pondérée).
- Validation manuelle de chaque fonctionnalité dans le navigateur et décision des correctifs à appliquer.
- Choix de garder un code enregistré visible et protégé contre les pertes silencieuses dans l'éditeur de formule.
- Préparation de la démonstration et réponses aux questions du jury.

## Engagement de l'équipe

Chaque membre du projet sait expliquer l'architecture, le fonctionnement du moteur de calcul et le rôle de chaque fichier, et peut reproduire les étapes de construction sans l'IA. Aucun code préexistant d'un ancien dépôt n'a été importé tel quel : cette version a été reconstruite dans ce dépôt pendant la fenêtre officielle de l'événement, par étapes commitées lisibles.
