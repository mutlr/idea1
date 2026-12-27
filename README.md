# Kauha

A mobile-first recipe app that installs on Android from Chrome. No framework and no server: `docs/` is the whole app, and GitHub Pages serves it as is.

## Commands

- `npm start`: preview at http://localhost:8080/kauha/
- `npm test`: logic tests
- `npm install && npx playwright install chromium && npm run test:phone`: every feature on a phone-sized screen, including offline
- `npm run build`: run after **every** change in `docs/`. It refreshes the offline file list and version, which is how installed phones learn there is an update.

## How imports work

Everything is in `docs/src/importer.js`. Only public interfaces are used, only when the user asks, and nothing is simulated.

| Source | What happens |
| --- | --- |
| Recipe websites on WordPress | Read directly through the site's public REST API |
| Other recipe websites | Need the import server below. Without it, the app asks for the text |
| YouTube | Title and channel. The description too, with a free API key added under Import settings |
| TikTok, Instagram | The link and TikTok handle are kept. The caption comes from a screenshot, read on the phone, or pasted text |

### Optional import server

`server/worker.js` reads the recipe data that a site publishes in its page, obeys robots.txt, stores nothing, and answers only `APP_ORIGIN`. To run it on Cloudflare's free plan: in Workers & Pages choose Create application, import this Git repository, name it `kauha-import` and set the root directory to `server`. Deploy, then put its address in the app under Import, Import settings.

## Prices

The user types prices per store (`docs/src/lib/prices.js`). Totals always say how many items they cover. A store feed can add the same records with `source: 'feed'`. Do not scrape the stores: their terms or database rights stand in the way.

## Where later features plug in

| Feature | Where |
| --- | --- |
| Store price feeds | `addPrice` records, joined on `priceKey` (the ingredient's `catalogueId`) |
| Finnish interface | Add `docs/src/i18n/fi.js` with the keys of `en.js`, and register it in `i18n/index.js`. Ingredient names already switch |
| Login and sync | Replace `load` and `put` in `docs/src/store.js` |
| A larger library | `library()` in `docs/src/views/discover.js` |

## Ingredient record

```js
{ id, catalogueId: 'potato', name: 'potato', nameFi: 'peruna', amount: 500, unit: 'g', category: 'produce', note: 'small' }
```

Foods without a `catalogueId` are left out of nutrition estimates, and diets are never suggested for a recipe that has one.

Nutrition values are typical figures for estimates, not taken from a food database. All sample recipes, creators and pictures are original. The font is Familjen Grotesk (SIL Open Font License, in `docs/fonts/`).

The screenshot reader is Tesseract.js (Apache 2.0, in `docs/vendor/ocr/`).
