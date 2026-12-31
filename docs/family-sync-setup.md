# Family sync: setup

The cellar lives on each phone. Family sync adds a shared copy in Firebase so
several phones see and edit the same bottles. The code is done and tested against
a local emulator; what is left is creating the Firebase project, which needs your
Google sign-in. About ten minutes, once.

Until the config file below exists, the app works exactly as before and the Family
Sync screen says sync is not set up.

## 1. Create the Firebase project

Use the Google account you want to own the family's data (a personal one, not a
work account).

1. Go to <https://console.firebase.google.com> and choose **Add project**.
   Name it (for example `cordial-wine`). Turn **Google Analytics off**.
2. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable.**
   Phones identify themselves anonymously; the invite code is what grants access.
3. **Build → Firestore Database → Create database.** Choose **production mode** and
   the location **northamerica-northeast1 (Montréal)**. The location cannot be
   changed later.
4. **Project settings (gear icon) → Your apps → Add app → Web (`</>`).**
   Nickname `Cordial`; leave Firebase Hosting unchecked. The console shows a
   `firebaseConfig` object. Keep that page open.

## 2. Give the app the configuration

In `CordialWine/`, copy `firebase.config.example.json` to `firebase.config.json`
and fill in the four values from the console:

```json
{
  "apiKey": "…",
  "authDomain": "your-project-id.firebaseapp.com",
  "projectId": "your-project-id",
  "appId": "…"
}
```

This file is in `.gitignore`: the fork is public, and although these values are
not passwords, publishing them would let strangers use your free quota.

## 3. Publish the security rules

Without this step the database refuses everything (production mode).

```powershell
npx firebase-tools@13 login
npx firebase-tools@13 deploy --only firestore:rules --project your-project-id
```

Or, with no command line: open `firestore.rules`, copy all of it, and paste it in
**Firestore Database → Rules → Publish**.

## 4. Try it

```powershell
npx expo start -c
```

(`-c` because the config file is read when the bundler starts.) Press `w` to try it
in a browser. On a phone, the Expo Go app from the store only runs projects on the
newest Expo SDK, and this project is on SDK 54: install the app with an EAS build
instead (`eas build -p android --profile preview` produces an installable APK).

1. Phone 1: **Cellar** tab → the small cloud icon next to the bottle count →
   **Create a Family Cellar**. An 8-character invite code appears.
2. Phone 2: same screen → type the code → **Join**. Bottles already on that phone
   are added to the shared cellar.
3. Change something on one phone; it shows up on the other within a second or two.

In the Firebase console, **Firestore Database → Data** shows `foyers/{code}` with
the bottles under it.

## How it behaves

- **Offline first.** Each phone works from its own copy, so the basement is fine.
  Changes made without signal are sent when the connection returns.
- **Conflicts.** If two phones edit the same bottle, the most recent edit wins.
  Deleting is an edit like any other.
- **The invite code is the key.** Anyone who has it can join and edit. Share it
  only with the family. There is no way yet to remove someone or change the code;
  if it leaks, create a new family cellar and have everyone join that one.
- **Identity is per installation.** Uninstalling the app, or clearing its data,
  makes that phone a stranger again: rejoin with the same code and everything
  comes back.
- **Leaving** keeps the bottles on the phone and stops the exchange.
- **Backups** (Settings) still work and do not contain the invite code.
- **Cost.** A family cellar uses a tiny fraction of Firebase's free tier. Opening
  the Cellar tab reads the whole shared cellar once (a few hundred documents
  against a daily allowance of 50,000).

## Not done yet

- **Real phones.** The sync was verified with two simulated phones: against the
  Firebase emulator (data level, and through the app's screens in a browser), and
  on 2026-12-31 against the real `cordial-wine` project (sign-in, rules, create,
  join, sync both ways, conflict, leave). It has not yet run on an actual phone.
- **Standalone builds (EAS).** `firebase.config.json` is not committed, so a cloud
  build would not include it; it has to be supplied to the build (an EAS file
  secret, or an `.easignore` that does not exclude it). Separately, `app.config.js`
  still names the upstream author's Expo account, which must become yours before
  any EAS build. Neither matters for Expo Go.
- **Google sign-in**, which the July spec mentioned, is replaced by anonymous
  identity plus invite code: it needs no setup and works in Expo Go. Named accounts
  could be added later without changing the data.

## For development

```powershell
npm run sync:check       # two simulated phones + security rules, against the emulator
npm run sync:emulators   # keep an emulator running to point the app at
```

Both need Java 11 or newer and touch no real project. To point the app at the
running emulator, use this as `firebase.config.json`:

```json
{
  "apiKey": "demo",
  "projectId": "demo-cordial-wine",
  "emulator": { "host": "127.0.0.1", "auth": 9099, "firestore": 8080 }
}
```

Two quirks of the emulator on Windows:

- It sometimes survives `sync:check` as a stray `java.exe` holding port 8080. If
  the next run says the port is taken, end that process.
- About one run in five, the check takes 90 seconds instead of 30. The SDK's
  connection to the emulator occasionally breaks when the simulated network comes
  back ("Received message larger than max" in the output), and the SDK waits up to
  a minute before reconnecting. The phones then converge and the checks pass.
