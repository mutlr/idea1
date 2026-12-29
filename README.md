# Munchlore

A recipe app for Android and iPhone, made with React Native and Expo (SDK 58). Everything except accounts, Plus and the shared library works without a server. Data is kept on the phone; with Plus it is also backed up to the account.

## Commands

Run `npm install` first.

- `npm run apk`: builds an installable Android app into `munchlore.apk`. Needs the Android SDK (`ANDROID_HOME`) and JDK 17
- `npm run android`, `npm run ios`: build and open on a connected phone or simulator. iOS needs a Mac
- `npm test`: logic tests
- `npm run test:screens`: every feature on a phone-sized screen, in a browser build, then backup and sharing on two phones with the real database rules. First run `npx playwright install chromium`
- `npm run test:sql`: who may do what in the database

`android/` and `ios/` are generated from `app.json`. Change `app.json`, not them.

## Where things are

| Folder | What |
| --- | --- |
| `src/app` | Screens. A file's path is its route |
| `src/components` | Shared interface parts |
| `src/lib`, `src/data` | Logic and food data, with no interface code |
| `modules/text-reader` | Reads screenshots on the phone: ML Kit on Android, Vision on iPhone |
| `supabase` | Tables, access rules and the AI search function |

## Before publishing

- **Name:** `name`, `slug` and `scheme` in `app.json`, and `app.name` in `src/i18n/en.js`. A new `scheme` also has to change in `src/cloud.js` and in Supabase under Authentication, URL Configuration.
- **App ID:** `com.munchlore.app` in `app.json` can still change, but not after the first release on a store.
- **Signing:** `npm run apk` signs with the public debug key. A store release needs a private key, kept out of this repository.

## How imports work

Everything is in `src/importer.js`. Pages are read only when the user asks, and nothing is simulated.

| Source | What happens |
| --- | --- |
| Recipe websites on WordPress | Read through the site's public REST API |
| Other recipe websites | The recipe data in the page itself is read. If there is none, the app asks for the text |
| YouTube | Title and channel. The user pastes the description: YouTube bans making recipes from its API's data |
| TikTok, Instagram | The link and TikTok handle are kept. The caption comes from a screenshot, read on the phone, or pasted text |

Links, text and pictures can also be shared to Munchlore from other apps.

## Accounts, Plus and AI search

Free for everyone: search by rules, meals, foods and filters. Plus adds AI search (`src/app/ai.js`), the weekly meal plan (`plan.js`), smart import (a button under pasted text) and ingredient swaps (`swap/[id].js`). `plus.js` lists what Plus includes; locked features lead there. The server side is in `supabase/`; the app side is `src/cloud.js`. Until `src/config.js` is filled in, the app says that AI search isn't switched on.

The live project is `afylduzebndoqgluyrpw` (Stockholm). Its tables were added through the Supabase connector, so before the first `supabase db push` there, mark the file as applied: `supabase migration repair --status applied 20261227150000`. To set up another project:

1. Create a Supabase project, then run `supabase link`, `supabase db push`, `supabase config push` and `supabase functions deploy ai-search ai-cook`.
2. Store a Gemini API key, from a paid account, as the function secret `GEMINI_API_KEY`. Optional: `GEMINI_MODEL`, `AI_DAILY_LIMIT` (30).
3. Put the project address and the **publishable** key in `src/config.js`.
4. Sign in once in the app, then make yourself a member and an editor in the SQL editor:

```sql
insert into memberships (user_id, plan, editor) select id, 'plus', true from auth.users where email = 'you@example.com'
on conflict (user_id) do update set plan = 'plus', editor = true;
```

- **AI tools:** `ai-cook` serves the plan, smart import and swaps, and shares the daily limit with AI search. The AI only chooses and rewrites. Portions, sums, nutrition, diets and the lactose check come from `src/lib/plan.js` and `src/lib/ai-recipe.js`.
- **Library:** an editor's own recipes get an "Add to the shared library" button. Add only recipes whose creator agreed. Everyone can then filter them, and AI search includes them.
- **Payments:** the payment provider's webhook should write `memberships` with the secret key. The app can only read it.
- **Email:** Supabase's built-in email only reaches members of the Supabase team, 2 an hour. Set up custom SMTP before others sign in, and add `{{ .Token }}` to the templates for codes.
- **Size:** the function reads the newest 300 library recipes per search. Past that, narrow them down in SQL first.
- **YouTube:** its rules forbid scraping, using API data to create new data, and charging for watching its embedded player. Don't fill the library or feed the AI from the YouTube API.

## Backup, sync and the shared list

The phone always has everything. `src/sync.js` sends what changed and fetches the rest; `src/lib/sync.js` decides what happens when both sides changed. The tables and rules are in `supabase/migrations/20261228220000_sync.sql`.

- **Spaces:** one personal space per Plus member, and one household space with only the shopping list. All writes go through `sync_push`, which refuses a phone that hasn't seen the newest changes.
- **When:** at opening, 1.5 seconds after a change, and every 5 seconds while a shared list is on screen.
- **Both changed the same thing:** recipes are kept in both versions, a ticked item stays ticked, the newest price wins, and an edit beats a deletion.
- **Plus:** only the person who starts a shared list needs it. Up to 6 people. If Plus ends, a backup can still be read but not written, and sharing pauses.
- **Not synced:** units and an unfinished recipe.

## Where recipes come from

- **Real recipes in the app:** `src/data/open-recipes.js`, adapted from recipes by the US National Heart, Lung, and Blood Institute (NIH). It says most of its site is public domain, but asks not to be shown as endorsing a product. So: always a source link, never its logo or photos, and steps in our own words. `tests/open-recipes.test.mjs` compares our nutrition with the published figures to catch wrong amounts.
- **Samples:** `src/data/samples.js`, by fictional creators and marked "Sample".
- **Creators:** the next section. Their recipes are on the server and come first in Discover.
- **Not allowed:** copying from recipe sites or recipe APIs. Spoonacular and Edamam forbid keeping their recipes.

## Creators and videos

Creators send in their own recipes at `/creator`, and an editor checks them at `/review`. Tables and rules: `supabase/migrations/20261229000000_creators.sql`. Nothing is scraped, and no video or picture is copied.

It is closed until both of these are done in the SQL editor. The app can do neither:

```sql
update permission_texts set approved = true where version = 1; -- once a lawyer has checked the wording
insert into creator_invites (email) values ('creator@example.com'); -- lower case, the address they sign in with
```

- **Record:** each submission keeps the account name, the time and the version of the wording. Wording that someone agreed to can't be changed: add a new version.
- **Withdrawing:** the creator can do it in the app, and the recipe leaves the library at once. Deleting the account does the same. Phones drop it the next time they fetch the library; a copy that a user saved stays theirs.
- **Videos:** `src/components/video.js`. YouTube plays in its official player, after a tap. TikTok and Instagram open in their own app. Keep watching, and recipes with a video, free: YouTube bans charging for its player.

## Prices

The user types prices per store (`src/lib/prices.js`). Cheapest store (`compareStores`, a Plus feature) compares stores only on items priced in all of them. A store feed can add the same records with `source: 'feed'`. Do not scrape the stores: their terms or database rights stand in the way.

## Where later features plug in

| Feature | Where |
| --- | --- |
| Store price feeds | `addPrice` records, joined on `priceKey` (the ingredient's `catalogueId`) |
| Finnish interface | Add `src/i18n/fi.js` with the keys of `en.js`, and register it in `i18n/index.js`. Ingredient names already switch |
| Syncing another kind of data | One line in `KINDS` in `src/sync.js`. The table takes any kind |
| A new Plus feature | A line in `src/app/plus.js`, and `useAi` from `src/components/plus.js` |
| TikTok player | `videoOf` in `src/lib/video.js`, once TikTok has agreed in writing |
| Payments | A webhook that writes `memberships` |

## Ingredient record

```js
{ id, catalogueId: 'potato', name: 'potato', nameFi: 'peruna', amount: 500, unit: 'g', category: 'produce', note: 'small' }
```

Foods without a `catalogueId` are left out of nutrition estimates, and diets are never suggested for a recipe that has one.

Nutrition values are typical figures for estimates, not taken from a food database. All sample recipes, creators and pictures are original. The font is Familjen Grotesk (SIL Open Font License, in `assets/fonts/`).
