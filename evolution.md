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

## 2026-12-02

### Phase 4 — PWA et mode hors ligne

- Ajout du manifeste web avec démarrage autonome et nom d’application.
- Ajout d’icônes PNG adaptées aux écrans mobiles et d’une icône SVG.
- Ajout d’un point d’entrée `index.html` pour l’hébergement statique.
- Ajout d’un service worker qui met en cache l’application et ses ressources nécessaires.
- Ajout du repli vers la version en cache lorsque la connexion est indisponible.
- Ajout de l’indication d’état hors ligne et du bouton d’installation lorsqu’il est proposé par le navigateur.
- L’installation nécessite un contexte sécurisé : HTTPS ou `localhost`; l’ouverture directe du fichier HTML ne prend pas en charge les service workers.
- Validation : syntaxe JavaScript vérifiée, manifeste et icônes contrôlés, scénario de pré-cache et de navigation hors ligne simulé.

### Phase 5 — Notes quotidiennes et édition

- Ajout de notes quotidiennes datées, consultables et modifiables depuis le sélecteur de date.
- Remplacement du calendrier natif par un calendrier intégré, localisé en français et cohérent avec le thème clair/sombre.
- Navigation par mois, bouton « Aujourd’hui », jours futurs désactivés et fermeture avec Échap ou clic extérieur.
- Remplacement des menus natifs de catégorie par des menus intégrés, cohérents avec le calendrier et utilisables au clavier; mise à jour du cache PWA hors ligne.
- Enregistrement automatique des notes et sauvegarde immédiate lors du changement de champ ou de la fermeture.
- Ajout d’un historique paginé des activités.
- Modification du nom, de la catégorie, de l’heure de début et de fin d’une activité.
- Saisie manuelle des activités en heures et en minutes, avec conversion en durée enregistrée.
- Réorganisation de l’affichage PC en trois zones : navigation latérale soignée, contenu central conservé et statistiques avec anneau circulaire, activité hebdomadaire et progression des habitudes.
- Adaptation aux écrans intermédiaires et aux téléphones avec navigation inférieure et panneaux empilés; cache PWA actualisé.
- Adoption de F-Mind comme nom du site et de la méthode CALME comme signature de productivité dans l’interface et la PWA.
- Élargissement de la barre latérale sur ordinateur et tablette pour donner plus d’espace à la navigation.
- Ajout d’un minuteur Pomodoro configurable, avec pauses courtes/longues, progression circulaire et sauvegarde persistante.
- Remplacement de l’onglet Statistiques par Paramètres; les analyses détaillées restent accessibles depuis le panneau latéral.
- Ajustement de la vue PC compacte pour conserver les trois colonnes et rapprocher l’affichage du modèle fourni.
- Agrandissement des textes, cartes et graphiques dans les colonnes sur PC, en conservant la mise en page compacte.
- Gestion personnalisée des catégories : ajout, suppression, validation des noms et conservation des catégories dans l’historique des activités.
- Ajout de raccourcis clavier pour la navigation et mémorisation de l’onglet actif lors de l’actualisation.
- Adoption du logo F-Mind fourni et harmonisation de l’interface et des icônes PWA avec sa palette violette et sombre.
- Harmonisation des barres de défilement de la page et des panneaux avec la palette violette, sur les thèmes clair et sombre.
- Conservation du nom et de la durée saisis dans le formulaire d’activité lors du changement de catégorie.
- Ajout d’un effet de survol discret et violet au bouton « Ajouter manuellement ».
- Mise en forme des flèches natives des champs numériques et suppression de leur fond distinctif pour les intégrer visuellement aux champs.
- Ajout direct d’une nouvelle catégorie depuis le menu de catégorie de l’activité, avec sélection immédiate et conservation du formulaire en cours.
- Réduction des catégories par défaut à Code, Apprentissage et Business, avec migration des anciennes valeurs par défaut sans supprimer les catégories des activités historiques.
- Conservation des sauvegardes/imports existants avec une migration automatique vers une collection de notes vide.
- Validation : scénario simulé couvrant la sauvegarde d’une note, la migration d’anciennes données et la modification d’une activité.
- Validation visuelle et interactive du calendrier : mois en français, sélection d’une date passée et retour à aujourd’hui.

### Orientation recommandée pour la synchronisation

- Utiliser Supabase et PostgreSQL comme base distante, avec authentification et règles d’accès par utilisateur.
- Garder un stockage local IndexedDB pour préserver l’usage hors ligne; la synchronisation cloud reste prévue en Phase 7 et n’est pas encore activée.
