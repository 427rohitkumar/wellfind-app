# Wellfind Academic: mobile app

React Native (Expo) app for Wellfind Academic teachers and admin staff. It talks to the `wellfind-api` backend.

## Requirements

- [React Native / Expo environment](https://docs.expo.dev/get-started/set-up-your-environment/) (Android Studio for Android, Xcode for iOS)
- Node.js LTS and [pnpm](https://pnpm.io/installation)
- The `wellfind-api` backend running locally (default `http://localhost:3004`) when developing

## Run it

```sh
pnpm install
pnpm android     # or: pnpm ios
```

## Environments and API address

Nothing environment-specific is hard-coded. Everything is read from [`.env`](./.env) by [`env.ts`](./env.ts):

| Variable | Meaning |
| --- | --- |
| `EXPO_PUBLIC_APP_ENV` | `development`, `preview` or `production`. Set per command by the scripts and by `eas.json`. |
| `EXPO_PUBLIC_API_URL_DEVELOPMENT` | API used by development builds (local backend) |
| `EXPO_PUBLIC_API_URL_PREVIEW` | API used by preview (tester) builds |
| `EXPO_PUBLIC_API_URL_PRODUCTION` | API used by production builds, must be a public `https` URL |
| `EXPO_PUBLIC_API_URL` | Optional override for all environments |

- **Physical phone in development**: `localhost` is the phone itself. Create `.env.local` (git-ignored) with
  `EXPO_PUBLIC_API_URL=http://<your-pc-ip>:3004`.
- **Android emulator**: `localhost` is mapped to the host PC (`10.0.2.2`) automatically.
- A production build refuses to start the build if its API URL is `localhost` or not `https`.
- After editing `.env`, restart Expo with `pnpm start -c`.

| Command | App environment |
| --- | --- |
| `pnpm start`, `pnpm android`, `pnpm ios` | development |
| `pnpm start:preview`, `pnpm android:preview` | preview |
| `pnpm start:production`, `pnpm android:production` | production |
| `pnpm build:<development\|preview\|production>:<ios\|android>` | EAS cloud build (see below) |

### EAS cloud builds

Local builds need nothing extra. For EAS builds, run `eas init` (or set `EXPO_OWNER` and `EAS_PROJECT_ID` in the environment) so the app is linked to your own Expo account.

The app id is `com.wellfind.academic` (`.development` and `.preview` variants are installed side by side).

## Speed: how data is cached

Server data goes through React Query with a persistent cache (see `src/lib/api/`):

- Screens show the last known data instantly, including right after app start, and refresh it quietly in the background.
- Data is only re-requested once it is older than its `staleTime` (30 s by default, longer for rarely-changing data such as the profile).
- Saving changes (accept an allocation, record a payment, ...) refreshes the related data immediately.
- Data also refreshes when the app returns to the foreground, when you come back to a screen, and on pull-to-refresh.
- If a refresh fails (offline), the screen keeps showing the cached data.
- The cache belongs to the signed-in user and is wiped on sign-out.

## Quality checks

```sh
pnpm lint
pnpm type-check
pnpm test
pnpm check-all   # all of the above
```

## Project layout

```
src/
  app/          Expo Router routes: (app) teacher tabs, admin, login, forgot-password
  features/     admin, teacher, auth, splash
  components/   ui (text, icons, theme) and wf (shared screens/cards)
  lib/          api (client, cache), auth, hooks, storage
env.ts          environment + app identity
app.config.ts   Expo config
```
