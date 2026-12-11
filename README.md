# Zero-Exuce

**ZERO EXCUSE** — Application Web & PWA hybride de musculation, street workout et entraînement maison.

## Fonctionnalités
- **Accueil & Inscription Express** : création de profil en 3 étapes avec accès direct permanent.
- **Séances guidées & animées** : lecteur guidé avec chronomètre, repos automatique et illustrations animées du Coach.
- **Focus Corps** : 6 catégories (`Abdos`, `Bras`, `Pecs`, `Jambes`, `Fessiers`, `Dos & Épaules`) entièrement personnalisables.
- **Gamification Aura Farming** : rangs quotidiens `E` → `B` → `A` → `S PRIME`, Tableau d'Honneur 24h, Quêtes entre amis et Défis 1v1.
- **Club (Communauté)** : échanges, commentaires, réactions et modération complète du Coach.
- **Boutique ZEX Nutrition & Tenues** : catalogue en F CFA, panier et commande directe WhatsApp.
- **Portail Coach isolé (`/coach`)** : gestion sécurisée des catégories/exercices, défis, boutique et modération.

## Démarrage local

```bash
npm install
npm run dev
```

## Build & Déploiement Vercel

```bash
npm run build
```

Configuration prête dans `vercel.json` (SPA rewrite pour `/coach` et cache PWA optimisé).

