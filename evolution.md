# Evolution du projet

Ce fichier journalise les mises à jour applicatives, les décisions techniques et les validations réalisées.

## 2026-12-01

### Prototype initial

- Application web locale de suivi des habitudes et activités.
- Interface responsive avec thème clair/sombre.
- Suivi quotidien des habitudes sur 14 jours.
- Chronomètre d’activité et saisie manuelle.
- Statistiques sur sept jours par journée et catégorie.
- Sauvegarde locale dans `localStorage`.

### Phase 1 — Fiabilisation des données

- Ajout de la validation des habitudes, activités et chrono actifs au chargement.
- Ajout d’une sauvegarde de secours automatique avant chaque écriture.
- Ajout d’une restauration possible depuis la sauvegarde de secours.
- Ajout de l’export JSON téléchargeable.
- Ajout de l’import JSON avec validation et confirmation.
- Ajout de confirmations avant suppressions.
- Conservation du chrono actif après rechargement.
- Affichage des erreurs de stockage dans l’interface.

### Phase 2 — Objectifs et habitudes

- Ajout d’un objectif hebdomadaire configurable pour chaque habitude.
- Ajout d’une barre de progression des habitudes selon leur objectif.
- Ajout d’objectifs hebdomadaires en minutes par catégorie.
- Affichage de la progression des objectifs par catégorie dans les statistiques.
- Compatibilité avec les anciennes données grâce à une migration vers sept jours par habitude.

### Phase 3 — Analyses approfondies

- Ajout d’une vue des tendances sur 30 jours.
- Ajout d’une vue des tendances sur 90 jours.
- Ajout d’une comparaison entre la semaine actuelle et la semaine précédente.
- Calcul du pourcentage d’évolution hebdomadaire.
- Identification de la journée la plus active.
- Identification du créneau horaire le plus productif.
- Ajout d’insights contextuels dans les statistiques.

### Validation technique

- Vérification de la syntaxe JavaScript du fichier HTML avec `node --check`.
- Vérification de la présence des principales fonctionnalités des analyses.
