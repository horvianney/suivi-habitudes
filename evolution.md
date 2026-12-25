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

## 2026-12-09

### Phase 6 — Page d’accueil et authentification initiale

- Ajout d’une page d’accueil pixel RPG bilingue (`index.html`) avec captures PC/tablette/mobile et polices locales.
- Ajout de `auth.html` et du SDK `vendor/supabase.js` pour l’inscription / connexion / vérification OTP via Supabase.

## 2026-12-19

### Phase 7 — Audit complet, correctifs P0–P4, architecture modulaire et synchronisation

- **Correctifs critiques (P0)** :
  - `saveStateToLocal` n’écrase plus `suivi.v1.backup` lors de clics sans mutation (changement d’onglet, menus, pagination).
  - Création des pages légales bilingues `cgu.html` et `politique-confidentialite.html` (liens 404 corrigés).
  - Correction de la navigation `›` du calendrier (`<=` au lieu de `<`) pour revenir au mois courant.
  - Correction des graphiques de tendances 30/90 jours (`getTrendBuckets`) pour inclure aujourd’hui et hier et respecter le total de période à la journée complète (`00:00:00` → `23:59:59`).
  - Validation stricte des identifiants (`validEntityId`) bloquant toute injection XSS via import JSON, validation réelle des dates (`validDateKey` rejette `2026-02-31`), rejet des noms d’habitudes vides et nettoyage des objectifs orphelins.
  - Réinitialisation propre de `categoryDropdownAdding` à la fermeture extérieure du menu catégorie.
  - Protection `try/catch` sur tous les accès `localStorage` et `sessionStorage` et affichage global de `storageError` sur tous les onglets.
  - Protection contre le donut `NaN%` pour une activité de `0 ms`.
  - Correction du décalage autour de minuit pour la saisie manuelle et autorisation des minutes > 59.
  - Suppression possible des objectifs par catégorie et migration de catégories respectant les objectifs existants.
- **UX, accessibilité et PWA (P1)** :
  - Sélecteur de thème manuel (`Système` / `Clair` / `Sombre`) et sélecteur de langue (`FR` / `EN`) avec tutoiement harmonisé.
  - Pomodoro enrichi : compteur journalier réinitialisable, carillon Web Audio, notifications navigateur, titre d’onglet dynamique, enregistrement automatique en activité et `skip` respectant la pause longue.
  - Chrono d’activité avec pause/reprise et annulation, choix de la date à l’ajout manuel et édition directe dans *Aujourd’hui*.
  - Habitudes : renommage, réorganisation, archivage/restauration, record de série (`bestStreak`) et grille 14 / 30 jours.
  - Notes quotidiennes : points indicateurs dans le calendrier, compteur de caractères, liste déroulante et recherche instantanée.
  - Catégories : renommage propagé partout et couleurs personnalisables stables.
  - Historique : recherche, filtre par catégorie et export CSV (UTF-8 avec BOM).
  - Remplacement des `alert()` / `confirm()` natifs par des modales accessibles et toasts avec action « Annuler » (Undo).
  - Renommage du point d’entrée principal en `app.html` avec redirection de compatibilité depuis `Suivi _ habitudes et activités.html`.
  - Suppression de Google Fonts externe (confidentialité + hors ligne), ajout de `icon-maskable-512.png`, remplacement de `icon.svg` par un vrai vecteur, raccourcis manifeste PWA, versionnage `fmind-shell-v27` léger avec garde `response.ok`, `{ ignoreSearch: true }` et Stale-While-Revalidate.
  - Conversion des captures de la landing en `.webp` (`<picture>`), balises Open Graph / Twitter Card et menu mobile.
- **Architecture modulaire, tests & CI (P2)** :
  - Découpage en modules ES natifs (`css/app.css`, `js/*.js`, `js/views/*.js`) sans bundler.
  - Suite de tests automatisés (`npm test` via `node --test`) + workflow GitHub Actions (`.github/workflows/ci.yml`) + `README.md` + `.gitignore` + `package.json`.
  - Content Security Policy (CSP) stricte sans script en ligne sur toutes les pages.
- **Compte & synchronisation Supabase (P3–P4)** :
  - Connexion complète entre `auth.html` et `app.html` (statut compte, synchronisation manuelle/automatique LWW avec tombstones, déconnexion, suppression de compte).
  - `auth.html` enrichi : détection de session existante, mot de passe oublié / réinitialisation, cooldown anti-spam sur le renvoi de code, bascule FR/EN unifiée.
  - Passage aux identifiants `crypto.randomUUID()` et miroir local `IndexedDB`.
  - Ajout de la migration SQL `supabase/migrations/001_initial_schema.sql` (table `fmind_user_data`, RLS strict `auth.uid() = user_id`, RPC `delete_user_account()`).

## 2026-12-20

### Phase 8 — Migration Neon Auth & Data API et refonte professionnelle

- **Migration Supabase → Neon (`calm-hill-68963977` / `F-Mind`, `aws-eu-central-1`)** :
  - Liaison du projet en local (`.neon` ajouté à `.gitignore`, `.env.local` non versionné).
  - Remplacement de `supabase/migrations/001_initial_schema.sql` par `neon/migrations/001_initial_schema.sql` appliquée sur `neondb` : table `public.fmind_user_data` (`ON DELETE CASCADE` vers `neon_auth."user"(id)`), trigger `updated_at`, RLS activé (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) limité au rôle `authenticated` via `auth.user_id() = user_id::text` (droits révoqués pour `public` et `anonymous`), et RPC `public.delete_user_account()` (`SECURITY DEFINER`).
  - Remplacement de `js/supabase-sync.js` par `js/neon-sync.js` : client `fetch` natif sans dépendance pour Neon Auth (Better Auth, cookie `HttpOnly`, cache JWT EdDSA avec rafraîchissement auto via `/token`) et PostgREST Data API, en conservant la fusion `mergeStates` LWW avec tombstones.
  - Mise à jour de `js/config.js`, `js/auth.js` (support `?token=` pour la réinitialisation), `js/main.js`, `js/i18n.js`, `cgu.html`, `politique-confidentialite.html`, `README.md` et de la CSP `connect-src` dans `app.html` et `auth.html`.
  - Suppression de `vendor/supabase.js` (-222 Ko) et de l’ancien dossier `supabase/`.
- **Refonte sobre et professionnelle de l’accueil et de l’authentification** :
  - Refonte complète de `index.html` / `js/landing.js` et `auth.html` / `js/auth.js` dans un style calme et épuré aligné sur `css/app.css` (thèmes clair / sombre / système et typographie système sans-serif).
  - Suppression des éléments pixel/RPG et des polices `landing/press-start-2p.ttf` et `landing/vt323.ttf` (-262 Ko).
  - `auth.html` enrichi : onglets segmentés Connexion / Inscription, bouton Afficher / Masquer le mot de passe, indication « 12 caractères minimum. » au-dessus du champ, validation différée après interaction et lien direct pour continuer en mode local.
  - `index.html` enrichi : en-tête collant translucide, aperçus multi-appareils arrondis, cartes de fonctionnalités et étapes numérotées, accordéon FAQ exclusif, nom de créateur mis à jour en **Vianney HOR**, et dictionnaire anglais réécrit.
  - Ajout sobre des contacts : `contact@vianneyhor.com` (FAQ, pied de page et sections Contact des pages `cgu.html` et `politique-confidentialite.html` FR/EN) et `WhatsApp (+228 91 83 95 95)` (`https://wa.me/22891839595`).
  - Cache PWA `service-worker.js` incrémenté jusqu’à `fmind-shell-v34` (`neon-sync.js` et `sw-update.js` ajoutés, `vendor/supabase.js` retiré).
  - Bouton de mise à jour PWA en un clic (`js/sw-update.js`, activation contrôlée via `SKIP_WAITING` dans `service-worker.js`, intégré sur `app.html`, `auth.html` et `index.html` avec sauvegarde des notes en cours avant rechargement).
  - Bouton **Signaler un problème** (`app.html` barre latérale, `js/views/settings.js` carte *Aide et support*, pied de page `index.html`, modale accessible `openReportModal` et `buildIssueReport` dans `js/ui-feedback.js`) : choix du type, description obligatoire, diagnostic technique optionnel sans donnée personnelle, envoi par e-mail (`contact@vianneyhor.com`), WhatsApp ou copie.
  - Optimisation conversion de la landing page (`index.html`, `js/landing.js`) : hero en 2 colonnes avec mini-démo interactive (habitudes cliquables `1/3 → 3/3` + minuteur Pomodoro `25:00`), comparatif Avant / Avec F-Mind, tarifs transparents côte à côte (Mode local `0 €` vs Avec compte sync `0 €`), FAQ orientée objections (5 questions) et clés FR/EN complètes.
- **Validation technique** :
  - Audit complet du dépôt et de l’historique Git : aucune clé secrète ni fichier `.env` / `.neon` exposé.
  - Tests unitaires étendus dans `tests/sync-and-i18n.test.js` (absence de références `supabase.co` / `vendor/supabase.js`, gestion `offline` / `unauthenticated`, cycle de mise à jour contrôlée `SKIP_WAITING`, formatage `buildIssueReport` sans donnée personnelle) : **29/29 tests passent** (`npm test`).
  - Test E2E réel contre Neon Auth + Data API (inscription, session, JWT EdDSA, upsert/merge, lecture authentifiée, rejet anonyme HTTP 401, suppression de compte en cascade et invalidation de session).
  - Vérification navigateur sur `index.html` et `auth.html?mode=login` sans erreur console ni violation CSP (onglets, afficher/masquer mot de passe et accordéon FAQ exclusif).
  - Push sur GitHub (`origin/main`, commit `348f81b`).
- **Prochaines étapes prévues** :
  - Achat du nom de domaine et déploiement HTTPS (avec ajout du domaine dans **Neon Console → Better Auth → Trusted domains**).
  - Évaluer un proxy sur le même domaine pour éviter tout blocage de cookies tiers sur Safari / iOS.
  - Ajouter 2 ou 3 habitudes d’exemple cliquables au premier lancement.

## 2026-12-21

### Phase 9 — Optimisation Mobile-First & Audit de sécurité

- **Architecture Mobile-First (`css/app.css`)** :
  - Passage d’une base desktop à une base mobile (`0px+`) avec montée progressive par `min-width` (`821px`, `1000px`, `1200px`).
  - Support complet `100dvh`, marges `env(safe-area-inset-*)` sur la barre de navigation fixe inférieure et les bannières, `scroll-padding-bottom` pour éviter le masquage au focus clavier.
  - Prévention du zoom automatique iOS (saisies à `16px` sur mobile), cibles tactiles ≥ `44px` sur `@media (pointer: coarse)`, et grilles d’habitudes adaptées sur petit écran (`7` colonnes × 2 rangées pour 14 jours, `6` colonnes pour 30 jours).
  - Cache PWA `service-worker.js` incrémenté à `fmind-shell-v35`.
- **Audit de sécurité complet** :
  - Test d’intrusion RLS en direct sur Neon PostgreSQL (`User A` vs `User B` + anonyme) : isolation inter-utilisateurs (`SELECT`, `INSERT` forgé `403`, `UPDATE`, `DELETE`) et blocage anonyme de `rpc/delete_user_account` (`401`) validés.
  - Vérification navigateur mobile (`390×844`) et desktop (`1280×800`) sans débordement horizontal, zéro erreur console et zéro violation CSP ; **29/29 tests passent** (`npm test`).
- **Durcissement sécurité (suite à l’audit)** :
  - Retrait du `token` de session dans `localStorage` (`js/neon-sync.js`) : seules les métadonnées utilisateur non sensibles restent en cache hors ligne, l’authentification s’appuyant exclusivement sur le cookie `HttpOnly`.
  - Neutralisation des préfixes de formules CSV (`=`, `+`, `-`, `@`, `\t`, `\r`) dans `csvCell()` (`js/utils.js`).
  - Rejet des clés réservées de prototype (`__proto__`, `constructor`, `prototype`) dans `validCategoryName()` et `Object.create(null)` pour `categoryColors` (`js/schema.js`).
  - Plafond de `5 Mo` à l’import de fichiers JSON (`js/main.js`, `js/i18n.js`).
  - Cache PWA `service-worker.js` incrémenté à `fmind-shell-v36` ; **31/31 tests passent**.
