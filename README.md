# Naproti Kostky

Gioco di dadi con multiplayer online (frontend statico + backend Convex).

## Avvio locale

1. Installa dipendenze:
   ```bash
   npm install
   ```
2. Avvia Convex in dev:
   ```bash
   npx convex dev
   ```
3. Crea/usa `.env.local` con:
   ```bash
   NAPROTI_CONVEX_SITE_URL=https://<deployment>.convex.site
   ```
4. Genera config runtime:
   ```bash
   npm run build
   ```
5. Avvia frontend in locale:
   ```bash
   npx serve .
   ```

## Deploy Vercel (env)

Imposta in Vercel Project Settings:

- `NAPROTI_CONVEX_SITE_URL` (obbligatoria) = `https://<deployment>.convex.site`
- `NAPROTI_APP_ENV` (opzionale) = `production`

