# Push Notifications PWA Demo

A minimal TypeScript project showing how to:

- Register a Progressive Web App that requests push-notification permission (including iOS 16.4+ PWAs).
- Store browser push subscriptions on a Node/Express backend.
- Broadcast notifications to every opted-in device via a simple admin panel.
- Serve everything through a single Express server that can be exposed with ngrok.

## Stack

- **Frontend:** Vanilla TypeScript bundled with esbuild, service worker for push handling.
- **Backend:** Express + web-push, TypeScript compiled with `tsc`.
- **Data:** Subscriptions stored in `data/subscriptions.json`.

## Scripts

```bash
npm run build        # bundle client + compile server
npm run start        # run the built server (defaults to http://localhost:4173)
npm run dev          # start server with ts-node-dev (no bundling)
```

## Web Push Keys

VAPID keys are generated once via `npx web-push generate-vapid-keys --json > config/vapid.json`. The sample keys committed here are for demo purposes only; generate new ones for production.

## Deploy / Tunnel

After `npm run build && npm start`, you can expose the site publicly using `ngrok http 4173` (or any other tunneling tool) so mobile devices can subscribe.
