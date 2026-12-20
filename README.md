# F-Mind — Méthode CALME

Application web progressive (PWA) bilingue (FR / EN), locale par défaut et hors ligne, dédiée au suivi des habitudes, des activités, du minuteur Pomodoro et des notes quotidiennes.

## Fonctionnalités

- **Aujourd’hui** : habitudes du jour avec séries, chronomètre (démarrer / pause / reprendre / annuler / enregistrer), ajout manuel avec date choisie, édition en ligne, notes quotidiennes avec calendrier (indicateurs de notes), compteur de caractères et recherche.
- **Habitudes** : création, renommage, réorganisation, archivage/restauration, objectif hebdomadaire, série actuelle & record, grille 14 ou 30 jours.
- **Pomodoro** : durées configurables, pauses courtes/longues respectant la cadence, compteur du jour réinitialisable, enregistrement automatique en activité, carillon audio (Web Audio), notifications navigateur et décompte dans le titre d’onglet.
- **Analyses détaillées** : statistiques 7 / 30 / 90 jours (inclut toujours aujourd’hui et hier), comparaison hebdomadaire, insights, objectifs et couleurs stables par catégorie, historique avec recherche, filtre par catégorie et export CSV.
- **Paramètres** : thème clair / sombre / système, langue FR / EN, gestion des catégories (ajout, renommage propagé, couleur, suppression), export JSON / CSV, import JSON validé, restauration de sauvegarde de secours et réinitialisation locale.
- **Compte optionnel (Neon Auth + Data API)** : inscription / connexion / vérification OTP / mot de passe oublié / déconnexion / suppression de compte et synchronisation multi-appareils avec fusion LWW et tombstones.
- **PWA & confidentialité** : mode hors ligne via Service Worker (Stale-While-Revalidate), miroir IndexedDB, aucune publicité, aucun traceur, aucune requête externe vers Google Fonts, CSP stricte sur toutes les pages.

## Architecture (zéro bundler)

```text
index.html                         Page d'accueil bilingue (FR/EN, WebP)
app.html                           Application principale (modules ES natifs)
auth.html                          Authentification Neon Auth (e-mail, OTP, mot de passe oublié)
cgu.html                           Conditions Générales d'Utilisation (FR/EN)
politique-confidentialite.html     Politique de confidentialité (FR/EN)
Suivi _ habitudes et activités.html Redirection de compatibilité vers app.html
css/app.css                        Feuille de style (thèmes clair/sombre)
js/                                Modules ES (config, i18n, utils, schema, storage, pomodoro, neon-sync, ui-feedback, main, auth, landing, legal, redirect)
js/views/                          Vues (today, habits, pomodoro, stats, settings, insights, components)
neon/migrations/                   Schéma PostgreSQL + RLS + RPC delete_user_account()
tests/                             Tests unitaires et d'intégrité (node --test)
service-worker.js                  Cache PWA hors ligne
manifest.webmanifest               Manifeste PWA (+ icône maskable + raccourcis)
```

## Lancer en local

Les modules ES et le Service Worker nécessitent un serveur HTTP local (pas `file://`) :

```bash
python3 -m http.server 8765
```

Ouvre ensuite `http://localhost:8765/index.html` ou `http://localhost:8765/app.html`.

## Tests

```bash
npm test
```

## Activer la synchronisation Neon

Exécute le script [`neon/migrations/001_initial_schema.sql`](neon/migrations/001_initial_schema.sql) dans l’éditeur SQL de ton projet Neon (avec **Neon Auth** et **Data API** activés) pour créer la table `public.fmind_user_data`, activer le RLS strict (`auth.user_id() = user_id::text`) et ajouter la fonction RPC `public.delete_user_account()`.
