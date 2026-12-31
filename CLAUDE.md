# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

**Cordial** — an Expo / React Native app (iOS, Android, web) for browsing and managing cocktail recipes. Users track which ingredients they own, see which cocktails they can make, favorite recipes, build a shopping cart, and add their own recipes/ingredients. All data is on-device (no backend).

## Commands

```bash
npm start          # expo start (Metro bundler)
npm run android    # expo run:android
npm run ios        # expo run:ios
npm run lint       # eslint over the repo
npm test           # jest
```

`npm test` covers the wine cellar module only (see below); the cocktail side has no tests. `npm run typecheck` checks the TypeScript in `src/Cellier/`.

## Import alias

`~` maps to `src/` via `babel-plugin-root-import` (see [babel.config.js](babel.config.js)) and mirrored in [jsconfig.json](jsconfig.json). Use `~/Reducers/...`, `~/Utils/...` etc. Note: `getCocktailImage` in [src/Utils/images.utils.js](src/Utils/images.utils.js) uses raw `src/CocktailImages/...` in `require()` (root-import prefix, not `~`).

## Architecture

### State: classic Redux + redux-persist
Despite `@reduxjs/toolkit` being installed, this is **hand-written Redux** — string action-type constants + creators in `src/Reducers/*Actions.js`, plain switch-statement reducers in `src/Reducers/*Reducer.js`. RTK is used only for `configureStore` and `createSelector`.

Three slices combined in [store.js](store.js): `cocktails`, `ingredients`, `profiles`. State is persisted to the device via `redux-persist-expo-file-system-storage` (all three slices whitelisted). `serializableCheck`/`immutableCheck` are disabled because state holds `Cocktail`/`Ingredient` class instances.

- **cocktails** — `{ availableCocktails: [] }`, seeded from `defaultCocktails`.
- **ingredients** — seeded from `defaultIngredients`.
- **profiles** — `{ availableProfiles, selectedProfileID }`. A profile holds `favoritedCocktails`, `ownedIngredients`, `inCartIngredients` (arrays of IDs). `DEFAULT_PROFILE_ID = 1` cannot be deleted; deleting the active profile falls back to it.

All selectors live in [src/Utils/selectors.utils.js](src/Utils/selectors.utils.js) as memoized `createSelector`s.

### Default data vs. user data (important)
Recipes/ingredients carry an `editable` flag. Defaults (`editable: false`) come from `src/Constants/defaultCocktails.js` / `defaultIngredients.js`. On every app launch, `Stack` dispatches `refreshDefaultCocktails()` + `refreshDefaultIngredients()` ([src/Navigation/stack.js](src/Navigation/stack.js)), which **re-syncs non-editable items from the constants files** (adds new defaults, drops removed ones) while preserving user-created (`editable: true`) items and their profile associations.

So: to ship new built-in recipes, edit the `defaultCocktails.js` constant — the refresh-on-boot logic in [src/Reducers/cocktailsReducer.js](src/Reducers/cocktailsReducer.js) propagates them. User-created items get IDs `>= MIN_ID_FOR_NEW_ITEMS` (`1000000`, in [src/Constants/constants.js](src/Constants/constants.js)) to avoid colliding with default IDs.

**ID comparisons are always done via `.toString()`** throughout reducers/selectors, because IDs mix numbers (defaults) and other forms — match this pattern when editing.

### Images
Bundled cocktail photos are `src/CocktailImages/<id>.jpg`, resolved by a hardcoded `switch` (ids 1–217) in `getCocktailImage`. **Adding a new bundled image means adding both the file and a `case` there** — Metro requires static `require()` paths. User-added photos are copied into `${documentDirectory}images/<id>.jpg` via [src/Utils/cache.utils.js](src/Utils/cache.utils.js); the copied path is stored on the item's `uri` field. `SHOW_IMAGES` in constants gates images globally.

### Navigation
[src/Navigation/stack.js](src/Navigation/stack.js) is a stack navigator whose root screen is the bottom-tab navigator ([src/Navigation/tabs.js](src/Navigation/tabs.js): Cocktails / Ingredients / Cart). Detail + edit screens (CocktailDetails, CocktailEdit, IngredientDetails, IngredientEdit) and Settings are pushed on the stack.

### Backup / restore
[src/Utils/backup.utils.js](src/Utils/backup.utils.js) exports all three slices to a `cordial_backup.json` and re-imports via `setCocktails`/`setIngredients`/`setProfiles`. Uses Android Storage Access Framework with an `expo-sharing` fallback.

### UI
`react-native-paper` (Material 3) with a custom theme in [src/Constants/theme.js](src/Constants/theme.js), passed to both `PaperProvider` and the navigation container. `@shopify/flash-list` for long lists.

## Wine cellar module (`src/Cellier/`)

A fourth tab, **Cellar**, added in this fork. Everything lives in `src/Cellier/`, in TypeScript, so the cocktail side stays mergeable with upstream. The only touch points outside it: the tab in [tabs.js](src/Navigation/tabs.js), one line in [stack.js](src/Navigation/stack.js), the `cellier` slice in [store.js](store.js), and the cellar being included in the backup file ([backup.utils.js](src/Utils/backup.utils.js), [Settings.js](src/Screens/Settings.js)).

- **Naming**: domain code is in French (`FicheVin`, `Bouteille`, `Cave`, `lookupParCup`), matching the SAQ data. **UI text is English**, like the rest of Cordial. Wine attributes are shown as the SAQ provides them ("Rouge", "Vallée du Rhône").
- **State**: `state.cellier` — same hand-written Redux style as the cocktails (`Reducers/cellierActions.ts`, `cellierReducer.ts`), selectors in `Utils/selectors.ts`. A wine (`Vin`, identified by its barcode or SAQ code) is shared by its bottle lots (`Bouteille`: vintage, quantity, cellar, spot, price, drinking window). Records carry `majLe` and are soft-deleted (`supprime`) so a family sync can be added later without migrating data — always read through the selectors, which filter deleted records.
- **Lookup** (`Lookup/chain.ts`): bundled seed (`assets/seed/vins.json`, ~2,500 SAQ wines, works offline) → SAQ → Open Food Facts → web. SAQ data comes from the Adobe Catalog Service behind saq.com (`Lookup/saqCatalog.ts`): one request returns complete records, by name, by SAQ code (up to 100 per request), or by barcode passed as a 14-digit GTIN (`cupPourSaq`). A product keeps every barcode it ever had (`cups`), and a wine's identity is its SAQ code. Every source fails silently to the next one.
- **Fidèles de Bacchus** (`Data/bacchus.ts`, `Logic/avis.ts`): the seed also carries `avis`, keyed by SAQ code — their score out of 100 and drinking window for the vintage they tasted, plus the path of the review. Only those numbers are taken; their tasting notes are not copied (the fork is public). The window is shifted to the lot's vintage (`fenetreSuggeree`) and pre-fills the bottle form, with the SAQ's own "potentiel de garde" (`FicheVin.garde`, filled for about one wine in eight, and only numeric when it says "garder N ans") as the fallback (`suggestionFenetre`); read reviews through `seedAvis(codeSaq)`, never from the stored wine. Their pages are hand-edited static HTML: when the parser finds less, the harvest keeps the reviews it already had.
- **Wishlist**: adding a bottle removes the matching wish however the bottle was added (same product, or same name when the wish has no product). "Paste a list" takes plain lines or a table copied from Notion (first column = wine, other columns = the wish's note, `SAQ 12345678` or a saq.com link = the product).
- **Seed refresh**: `npm run seed` rebuilds `assets/seed/vins.json` from the codes in `data/saq_codes.txt` plus whatever Fidèles de Bacchus recommend today (~15 pages, ~30 SAQ requests), keeping wines SAQ has delisted. `.github/workflows/seed-update.yml` publishes it monthly as a release, which the app downloads in the background.
- **Barcode scanning**: `Components/BarcodeScanner.tsx` uses the native camera (expo-camera). In a browser expo-camera only reads QR codes, so `BarcodeScanner.web.tsx` decodes the webcam itself (the browser's `BarcodeDetector` when it supports EAN/UPC, otherwise ZXing). Both call the same lookup as typing the number.
- **Cellar layout**: a cellar (`Cave`) can carry `zones` (name, number of shelves, optional bottles per shelf); a bottle lot can then sit on a `zoneId` + `tablette` (shelf number, 1 = top). `Logic/plan.ts` derives the drawing from the lots — nothing is stored twice — and lots whose zone or shelf no longer exists simply show as "not placed". Drawn by `Components/CellarPlan.tsx` (one rectangle per zone) in the tab's Layout view; edited in `CellarLayoutEdit`.
- **Family sync** (`Sync/`, optional): mirrors the slice with Firestore (`foyers/{inviteCode}/{collection}/{id}`), last write wins on `majLe`. The Redux slice stays the offline source of truth, so this uses the Firebase **JS SDK** (works in Expo Go) with anonymous auth; knowing the invite code is what lets a phone join (`firestore.rules`). It is off unless `firebase.config.json` exists (gitignored, see [docs/family-sync-setup.md](docs/family-sync-setup.md)). `moteur.ts`, `foyer.ts` and `merge.ts` must stay free of React Native imports: `npm run sync:check` runs them in Node against the Firebase emulator (two simulated phones plus the security rules).
- **Screens**: `CellarScreen` (tab: Cellar / Layout / Wishlist / History), `WineAdd` (scan, search, manual), `BottleEdit` (form), `BottleDetails`, `CellarLayoutEdit`, `FamilySync`. They reuse Cordial's components and patterns (`ConfirmationDialog`, `useModalToggler`, Paper cards, FABs) — keep it that way rather than introducing new UI idioms.
- **Tests**: `npm test` (logic, lookup parsers against fixtures, reducer) and `npm run typecheck`. The SAQ site changes without notice: when a lookup stops working, re-check the live responses before trusting the fixtures.

## Directory map
- `src/Reducers/` — Redux actions + reducers (paired `*Actions.js` / `*Reducer.js`)
- `src/Utils/` — selectors + domain logic (cocktail availability, ingredient formatting, backup, image cache)
- `src/Models/` — `Cocktail`, `Ingredient`, `profile` classes
- `src/Screens/` — screen components
- `src/Components/` — reusable UI (cards, lists, modals, dialogs)
- `src/Constants/` — theme, tags, default seed data, app constants
- `src/CocktailImages/` — bundled recipe photos (`<id>.jpg`)

## Config notes
- App config is in [app.config.js](app.config.js) (not `app.json`). Bump `version`, `ios` config, and `android.versionCode`/`package` there for releases. EAS build config in [eas.json](eas.json).
- Web: the stack navigator sets `cardStyle: { flex: 1 }` ([stack.js](src/Navigation/stack.js)). Without it a screen grows as tall as its content in a browser instead of scrolling, and its bottom buttons (FABs, Save) fall out of reach. Native is unaffected.
- OTA updates are on (expo-updates, channel `preview`, Expo project `@robthestar/cordial-wine`). `npm run update -- --message "..."` publishes the current JavaScript to installed apps; they apply it the second time they are opened. An update only reaches builds with the same runtime version, which is `version` in app.config.js: after adding or upgrading a native library, bump `version` and make a new build (`eas build -p android --profile preview`) instead.
- `npm install` replaces the `node_modules` junction (it points to `C:\dev\CordialWine\node_modules`, outside OneDrive) with a real folder: move it back and recreate the junction afterwards.
- Lint config ([.eslintrc.js](.eslintrc.js)) treats inline styles and unused single-element style arrays as errors; unused vars prefixed `_` are allowed.
