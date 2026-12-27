# Kauha

A mobile-first recipe app that installs on Android from Chrome. No framework: `docs/` is the whole app, and GitHub Pages serves it as is. Everything except accounts, Plus and the shared library works without a server.

## Commands

- `npm start`: preview at http://localhost:8080/kauha/
- `npm test`: logic tests
- `npm install && npx playwright install chromium && npm run test:phone`: every feature on a phone-sized screen, including offline
- `npm run test:sql`: who may do what in the database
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

## Accounts, Plus and AI search

Free for everyone: search by rules, meals, foods and filters. Plus adds AI search (`docs/src/views/ai.js`). The server side is in `supabase/`; the app side is `docs/src/cloud.js`. Until `docs/src/config.js` is filled in, the app says that AI search isn't switched on.

The live project is `afylduzebndoqgluyrpw` (Stockholm). Its tables were added through the Supabase connector, so before the first `supabase db push` there, mark the file as applied: `supabase migration repair --status applied 20261227150000`. To set up another project:

1. Create a Supabase project, then run `supabase link`, `supabase db push`, `supabase config push` and `supabase functions deploy ai-search`.
2. Store a Gemini API key, from a paid account, as the function secret `GEMINI_API_KEY`. Optional: `GEMINI_MODEL`, `AI_DAILY_LIMIT` (30), `APP_ORIGIN`.
3. Put the project address and the **publishable** key in `docs/src/config.js`, and run `npm run build`.
4. Sign in once in the app, then make yourself a member and an editor in the SQL editor:

```sql
insert into memberships (user_id, plan, editor) select id, 'plus', true from auth.users where email = 'you@example.com'
on conflict (user_id) do update set plan = 'plus', editor = true;
```

- **Library:** an editor's own recipes get an "Add to the shared library" button. Add only recipes whose creator agreed. Everyone can then filter them, and AI search includes them.
- **Payments:** the payment provider's webhook should write `memberships` with the secret key. The app can only read it.
- **Email:** Supabase's built-in email only reaches members of the Supabase team, 2 an hour. Set up custom SMTP before others sign in, and add `{{ .Token }}` to the templates for codes.
- **Size:** the function reads the newest 300 library recipes per search. Past that, narrow them down in SQL first.
- **YouTube:** its API rules forbid using API data to create new data, and charging for watching its embedded player. Don't fill the library or feed the AI from the YouTube API.

## Prices

The user types prices per store (`docs/src/lib/prices.js`). Totals always say how many items they cover. A store feed can add the same records with `source: 'feed'`. Do not scrape the stores: their terms or database rights stand in the way.

## Where later features plug in

| Feature | Where |
| --- | --- |
| Store price feeds | `addPrice` records, joined on `priceKey` (the ingredient's `catalogueId`) |
| Finnish interface | Add `docs/src/i18n/fi.js` with the keys of `en.js`, and register it in `i18n/index.js`. Ingredient names already switch |
| Sync between phones | Accounts exist. Replace `load` and `put` in `docs/src/store.js` |
| Payments | A webhook that writes `memberships` |

## Ingredient record

```js
{ id, catalogueId: 'potato', name: 'potato', nameFi: 'peruna', amount: 500, unit: 'g', category: 'produce', note: 'small' }
```

Foods without a `catalogueId` are left out of nutrition estimates, and diets are never suggested for a recipe that has one.

Nutrition values are typical figures for estimates, not taken from a food database. All sample recipes, creators and pictures are original. The font is Familjen Grotesk (SIL Open Font License, in `docs/fonts/`).

The screenshot reader is Tesseract.js (Apache 2.0, in `docs/vendor/ocr/`).
