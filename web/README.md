# TALA Web

Next.js 16.4.4 créé avec create-next-app officiel. BFF connecté aux services NestJS.

Depuis la racine, `node .\scripts\dev.mjs` compile le web à partir des sources actuelles, puis démarre les services et la boîte email locale. Ouvrir http://localhost:3000. Après une modification du web, arrêter ce lanceur avec `Ctrl+C`, puis le relancer : la compilation est automatique. Ne pas publier .env.local.

Validation : `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:e2e` (backends construits, PostgreSQL et Edge disponibles).

Voir [le guide complet](../docs/clients-web-mobile.md).
