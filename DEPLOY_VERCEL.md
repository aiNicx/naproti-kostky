# Deploy su Vercel + Convex Cloud

## Architettura
- Frontend statico su Vercel (root del progetto).
- Backend/API realtime su Convex Cloud (`convex/http.ts` + funzioni Convex).

## Variabili ambiente Vercel
Imposta in Vercel Project Settings -> Environment Variables:

- `NAPROTI_CONVEX_SITE_URL` (obbligatoria): URL `https://<your-deployment>.convex.site`
- `NAPROTI_APP_ENV` (opzionale): `production`

## Build e runtime config
- Il comando build esegue `npm run build`.
- Lo script `scripts/build-runtime-config.cjs` genera `js/runtime-config.generated.js`.
- A runtime il client legge `globalThis.__NAPROTI_RUNTIME_CONFIG__.convexSiteUrl`.

## Sequenza rilascio
1. Deploy/aggiorna backend Convex:
   - `npx convex dev` in locale per verifiche.
   - `npx convex deploy` quando vuoi pubblicare backend produzione.
2. Configura env su Vercel (`NAPROTI_CONVEX_SITE_URL`).
3. Esegui deploy frontend su Vercel.
4. Verifica che `js/runtime-config.generated.js` punti al deployment Convex corretto.

## Smoke test post-deploy
1. Login/signup da browser nuovo.
2. Crea stanza e copia codice.
3. Join da secondo browser/dispositivo.
4. Ready di tutti i player e start.
5. Turno online: roll -> select -> confirm -> bank.
6. Refresh di una sessione e riconnessione stanza/match.
7. Fine partita e visualizzazione vincitore.

## Troubleshooting rapido
- Errore rete lato client:
  - Verifica `NAPROTI_CONVEX_SITE_URL` su Vercel.
  - Verifica che Convex deployment sia raggiungibile.
- Errore `unauthorized`:
  - Rieseguire login (token locale scaduto o invalido).
