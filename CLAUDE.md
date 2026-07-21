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

Jest is wired up but **no test files exist yet** — `npm test` currently finds nothing to run.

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
- OTA updates are disabled (`updates.enabled: false`).
- Lint config ([.eslintrc.js](.eslintrc.js)) treats inline styles and unused single-element style arrays as errors; unused vars prefixed `_` are allowed.
