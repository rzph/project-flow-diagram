---
name: project-flow-diagram
description: "Transform any project plan (renovation, DIY, hardware prototyping, construction site, cooking, etc.) into a left-to-right visual flow diagram of tasks, dependencies and durations, styled after the reference mosaic image (grouped inputs at left, each action block spans everything to its left it depends on, highlighted final delivery block at right). Use when the user submits a project, a task list, or asks for visual planning; produce a diagram, not prose."
---

# project-flow-diagram

Transformer un plan de projet en **diagramme de flux gauche-à-droite** : intrants groupés à gauche, blocs d'action qui englobent verticalement leur amont, bloc de livraison mis en valeur à droite. Modèle : `/home/rzph/Images/exemple.jpg` ; gabarit réutilisable : `{baseDir}/template.html` ; exemple rendu : `{baseDir}/exemple.svg`.

Appliquer ce skill dès qu'un projet, une liste de tâches ou une demande de planification visuelle est soumis.

## 1. Règle fondamentale de lecture et de dépendance

- Le diagramme se lit **strictement de gauche à droite**.
- **Règle d'amont** : un bloc d'action (tâche, étape, contrôle) englobe **verticalement tout ce qui se trouve à sa gauche et dont il dépend directement** — intrants/matériaux initiaux, tâches préparatoires, autorisations, sous-ensembles déjà assemblés. Visuellement : la hauteur du bloc couvre toutes les lignes amont qu'il consomme.
- **Branches parallèles** : les tâches indépendantes occupent des lignes distinctes qui avancent côte à côte.
- **Convergence** : quand une tâche exige l'achèvement de plusieurs branches, son bloc s'étend verticalement pour capter **toutes** ces branches entrantes.
- **Séquentialité** : les tâches qui s'enchaînent sur une même ligne progressent vers la droite, chacune englobant la précédente.

## 2. Structure visuelle et contenu

### En-tête
- **Titre du projet en gras.**
- Une ligne de métadonnées : durée totale estimée (ou fenêtre de réalisation), budget/contexte si pertinent, et la mention explicite : *« Lecture de gauche à droite : chaque bloc dépend de tout ce qui se trouve à sa gauche et en regroupe les résultats. »*

### Colonne d'entrée (extrême gauche — Intrants & prérequis)
- Ressources, matériaux, équipements, informations ou conditions initiales.
- Format : **quantité/spécification à gauche, intitulé à droite** (ex. : `12 m² · plaque BA13`).
- **Regrouper verticalement** les intrants rattachés à une même première tâche ou branche : c'est ce regroupement qui matérialise la dépendance.

### Colonnes de progression (Tâches & jalons)
Chaque bloc contient, dans cet ordre :
1. **Titre : verbe d'action clair en gras** (Déposer, Ragréer, Tirage câbles, Sécher, Assembler, Vérifier niveau…).
2. **Durée, toujours visible** : `2 j`, `4–6 h`, `24 h min (séchage)` — en distinguant **travail actif** et **attente** (séchage, prise, livraison).
3. **Spécifications / contraintes** : 1 à 3 lignes courtes max — détails techniques, outils, critères d'acceptation (ex. : `planéité < 3 mm/2 m`, `coupure disjoncteur avant intervention`, `hygrométrie < 65 %`).

### Dernière colonne (Livraison / Mise en service)
- Bloc final légèrement mis en valeur (teinte pastel) : achèvement, recette/validation finale ou mise en service, avec ses critères de recette.

## 3. Règles de rigueur projet

- **Dépendances honnêtes** : ne jamais faire converger deux branches vers une tâche si l'une n'est pas un prérequis technique ou logique réel.
- **Travail ≠ attente** : un séchage, une prise, un durcissement ou un délai fournisseur qui bloque la suite s'affiche explicitement avec sa durée ; indiquer si des tâches parallèles peuvent tourner pendant ce temps.
- **Chemin critique** : organiser la mise en page pour que le flux principal et les convergences multiples soient immédiatement repérables (les convergences = les blocs les plus hauts).
- **Concision** : pas de phrases longues, pas de jargon creux ; chaque ligne doit être actionnable sur le terrain. Unités métriques et durées explicites (heures, jours, semaines) par défaut.

## 4. Format de sortie

Ordre de priorité :
1. **Génération d'image** si un outil image est disponible — respecter strictement hiérarchie, alignements et lisibilité du texte.
2. **Sinon, ou si le texte généré est illisible/mal aligné : SVG propre ou HTML/CSS structuré** (voir gabarit). Le HTML/CSS grid est la voie la plus fiable : chaque colonne est une grille, chaque bloc une cellule dont `grid-row: span N` matérialise l'englobement vertical de l'amont. Un diagramme structuré clair peut compléter en secours.
3. En complément, toujours fournir une liste tabulée (tâche · dépend de · durée · contraintes) pour l'accessibilité.

Ne jamais livrer un long texte narratif : le livrable principal est le diagramme.

## 5. Gabarit

`{baseDir}/template.html` contient une mise en page complète (en-tête, colonne d'intrants, colonnes de progression, bloc pastel final) avec un projet d'exemple. Pour l'utiliser :
- Remplacer le contenu par celui du projet de l'utilisateur.
- Calculer les `row spans` : pour chaque bloc, compter les lignes amont qu'il englobe + sa propre hauteur ; les blocs de convergence traversent toutes les lignes de leurs branches entrantes.
- Vérifier avant livraison : (a) chaque bloc couvre bien tout son amont réel, (b) aucune convergence factice, (c) durées visibles dans chaque bloc, (d) le bloc final ressort en pastel, (e) tout tient à plat sans chevauchement.
