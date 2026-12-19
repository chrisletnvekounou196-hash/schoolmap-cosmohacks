# Déclaration d'utilisation de l'IA — SchoolMap (Cosmo Hacks 2026)

Conformément aux règles de transparence de Cosmo Hacks, voici comment l'intelligence artificielle a été utilisée dans ce projet. L'IA est autorisée par l'événement ; nous documentons ici son rôle de façon crédible et vérifiable.

## Résumé

L'IA a principalement servi d'**outil de développement assisté** : génération et reformulation de code, surtout pour le **JavaScript et l'interface web**, avec un soutien ponctuel sur l'architecture, la revue de code et la mise en forme de la documentation. Toute la conception fonctionnelle (choix des fonctionnalités, règles de calcul, parcours utilisateur) et toutes les décisions produit sont le fait de l'équipe.

## Ce que l'IA a fait concrètement

- **Code JavaScript et interface (rôle principal)** : modules d'affichage (tableau de bord, prévisions, saisie par matière, aperçu global, calendrier de révisions, graphiques Chart.js, simulateur What-If, assistant de démarrage, éditeur de formule par blocs), thème Tailwind/Lucide, dictionnaire de traductions FR/EN avec retraduction du contenu dynamique.
- **Python et noyau C (soutien secondaire)** : relecture et suggestions sur le parseur d'expressions et le solveur par dichotomie, la gestion des périodes trimestre/semestre, l'isolation des sessions par visiteur et la sauvegarde avant chargement d'un exemple.
- **Structure et documentation** : aide à structurer le dépôt, rédaction assistée du `README.md` et de ce fichier, reformulation de messages d'interface.

## Ce que l'équipe a fait elle-même

- Définition du problème, des utilisateurs cibles et du périmètre fonctionnel.
- Choix des règles de calcul (formule par défaut adaptée aux notes manquantes, pondération examen, valeur coefficientée = moyenne × coefficient, plafond 18/20 des devoirs de Français/Histoire-Géographie/Philosophie/EPS avec report, mode sauvetage).
- Validation manuelle de chaque fonctionnalité dans le navigateur et décision des correctifs à appliquer (formule active visible en permanence, protection du brouillon non enregistré, moyenne coefficientée affichée à côté de la moyenne isolée).
- Préparation de la démonstration et réponses aux questions du jury.

## Engagement de l'équipe

Chaque membre du projet sait expliquer l'architecture, le fonctionnement du moteur de calcul (Python + noyau C avec repli Python) et le rôle de chaque fichier, et peut reproduire les étapes de construction sans l'IA. Ce dépôt a été reconstruit pendant la fenêtre officielle de l'événement, par étapes commitées lisibles, pour présenter un code propre et explicable à l'oral en anglais.
