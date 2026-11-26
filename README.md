# project-flow-diagram

Skill pour agents de code : transformer n'importe quel plan de projet (rénovation, bricolage/DIY, prototypage matériel, chantier…) en un **diagramme visuel de flux de tâches, de dépendances et de durées**, inspiré de la logique de lecture gauche-à-droite d'une image de référence (mosaïque type treemap).

## Principe

- **Lecture strictement de gauche à droite** : chaque bloc d'action englobe verticalement tout ce qui se trouve à sa gauche et dont il dépend.
- **Colonne d'entrée** : intrants et prérequis, quantité à gauche / intitulé à droite, regroupés par première tâche consommatrice.
- **Colonnes de progression** : tâches avec verbe d'action, durée explicite (travail actif ≠ attente/séchage/livraison) et 1–3 lignes de contraintes.
- **Dernière colonne** : bloc de livraison/mise en service en teinte pastel.
- Convergences honnêtes (pas de flèches factices), chemin critique repérable, ligne par ligne actionnable.

## Contenu

- [`SKILL.md`](./SKILL.md) — les règles complètes du skill.
- [`template.html`](./template.html) — gabarit HTML/CSS grid réutilisable (`grid-row: span N` matérialise l'englobement vertical de l'amont).
- [`exemple.svg`](./exemple.svg) — rendu de référence (rénovation d'une chambre).

## Installation

Copier le dossier du skill dans le répertoire des skills de l'agent :

```sh
git clone https://github.com/rzph/project-flow-diagram
mkdir -p ~/.agents/skills
cp -r project-flow-diagram ~/.agents/skills/
```

Redémarrer la session de l'agent, puis soumettre un projet ou une liste de tâches : le skill produit le diagramme (image si un outil image est disponible, sinon SVG/HTML/CSS propre + tableau accessible).

## Licence

MIT
