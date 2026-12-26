# Kauha

A mobile-first recipe app that installs on Android from Chrome. No framework and no server: `docs/` is the whole app, and GitHub Pages serves it as is.

## Commands

- `npm start`: preview at http://localhost:8080/kauha/
- `npm test`: logic tests
- `npm install && npx playwright install chromium && npm run test:phone`: every feature on a phone-sized screen, including offline
- `npm run build`: run after **every** change in `docs/`. It refreshes the offline file list and version, which is how installed phones learn there is an update.

## What is simulated

Link import. `docs/src/importer.js` never opens the link and returns one of four samples, labelled "Demo". Caption reading in the same file is real.

## Where later features plug in

| Feature | Where |
| --- | --- |
| Real imports | Replace `importFromLink` in `docs/src/importer.js` and set `IS_DEMO = false`. Its contract is at the top of the file. Browsers can't read other sites directly, so it needs a small server; add that address to the Content-Security-Policy in `docs/index.html` as `connect-src`. |
| Finnish store prices | Join on `catalogueId`. Every recipe ingredient and shopping list item carries it (null for unknown foods), and `toGrams` in `docs/src/lib/units.js` turns amounts into grams to compare with pack sizes. |
| Finnish interface | Add `docs/src/i18n/fi.js` with the keys of `en.js`, and register it in `i18n/index.js`. Ingredient names already switch. |
| Login and sync | Replace `load` and `put` in `docs/src/store.js`. |
| A larger library | `library()` in `docs/src/views/discover.js`. |

## Ingredient record

```js
{ id, catalogueId: 'potato', name: 'potato', nameFi: 'peruna', amount: 500, unit: 'g', category: 'produce', note: 'small' }
```

Foods without a `catalogueId` are left out of nutrition estimates, and diets are never suggested for a recipe that has one.

Nutrition values are typical figures for estimates, not taken from a food database. All sample recipes, creators and pictures are original. The font is Familjen Grotesk (SIL Open Font License, in `docs/fonts/`).
