
# StockLab - Optimisation de la Gestion des Stocks

Projet DBT - Sciences de Données et Systèmes Intelligents
Année universitaire : 2026-2027

## Objectif
Optimiser la gestion des stocks : maximiser le profit et minimiser le coût de gestion.

On compare 3 algorithmes de 3 familles différentes :
1. Grid Search - Méthode exacte / Exhaustive
2. Gradient Ascent - Méthode déterministe basée sur la dérivée
3. Algorithme Génétique - Métaheuristique

## Modèle EOQ
Q* = sqrt(2 * D * S / H)

## Résultats principaux
- Grid Search : 0,0741 % d'erreur, 2,4805 ms, 100 % de réussite
- Algorithme Génétique : 0,2326 % d'erreur, très proche
- Gradient Ascent : 96,4647 % d'erreur, échoue

Conclusion : Grid Search domine pour la minimisation du coût.

## Technologies
- Python : Algorithmes d'optimisation
- R Shiny : Application interactive StockLab
- Cloud / MLOps : Déploiement

## Auteurs
- Hamza El Khadir
- Ismail Ezzaky
- Encadré par : Pr. Yassine
