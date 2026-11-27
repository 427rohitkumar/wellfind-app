# Push notifications in the app

Library: `expo-notifications` (config plugin + native FCM token) and `expo-device`. One library covers permission,
channel, FCM token, foreground display and tap handling, so no second notification package is needed.
Backend design, APIs, env isolation and the event list: `wellfind-api/API-DOC/mobile-push-notifications.md`.

## Firebase client config (per environment)

One Firebase project, three Android apps. Put each `google-services.json` here (git-ignored, never commit):

```
wellfind-app/firebase/google-services.development.json   # com.wellfind.academic.development
wellfind-app/firebase/google-services.preview.json       # com.wellfind.academic.preview
wellfind-app/firebase/google-services.production.json    # com.wellfind.academic
```

`app.config.ts` picks the file for `EXPO_PUBLIC_APP_ENV` (or the path in `GOOGLE_SERVICES_JSON`, which is what an EAS **file**
environment variable provides in cloud builds). Without a file the app still builds, warns `[firebase] No google-services.json`,
and push is simply unavailable. The package name inside each file must equal the build's package id (from `env.ts`); `app.config.ts` fails the build if it does not,
so the production file can never end up in a preview build.

EAS: create a file variable per environment, e.g. `eas env:create --name GOOGLE_SERVICES_JSON --type file --visibility secret --environment production`.

## Local setup

```powershell
pnpm install
npx expo prebuild --platform android      # android/ is generated; use --clean only if local.properties is preserved
pnpm android                               # development build (Expo Go does not support FCM)
```

Backend: set `NOTIFICATION_ENV=development` and the `FIREBASE_*` variables in `wellfind-api/.env`, run `pnpm migrate`.
Test on a real device or an emulator image with Google Play services (`Device.isDevice` is false on simulators, so no token is requested there).

## Behaviour

* Signed in -> create channel `wellfind-default` -> ask permission (Android 13+ system prompt) -> get FCM token -> `POST /api/notifications/devices/register`
  (with the build's environment). Runs on every sign-in/app start; token rotation re-registers; several devices per user are fine.
* Sign out -> `DELETE /api/notifications/devices/:id` using the old access token, local record cleared.
* Foreground: `setNotificationHandler` shows a banner and the unread badge refreshes. Background/terminated: Android shows the FCM
  notification itself on the same channel. Tap (any state) -> `useLastNotificationResponse` -> `resolveNotificationRoute`.
* Deep links: `src/features/notifications/navigation.ts` only opens whitelisted routes for the user's role/module permissions;
  anything else opens the Notification Center. Detail screens fetch through the API, which enforces access again.
* Bell + badge: `HeaderActions` (`src/components/wf`), screen `src/app/notifications.tsx`.

## Tests

`pnpm test` (jest): navigation rules, permission/token/channel, device register/refresh/unregister, foreground + tap handling,
Notification Center states, bell badge, logout unregister. These mock the native module: they do not prove delivery on a phone.

## Manual E2E checklist (needs a device + Firebase files + backend with FIREBASE_* set)

1. Install the development build; sign in as a teacher; accept the permission prompt. In the API DB `user-devices` has one active row, `environment=development`.
2. In the CRM, allocate a student to that teacher. Expect: tray notification (app in background and app killed), banner (app open), badge +1, entry in the Notification Center.
3. Tap it from each state: opens the student screen. Tap one as a teacher whose role cannot open it: Notification Center opens.
4. Sign in as finance/admin: mark a registration fee paid -> admin and the teacher get one notification each; marking it again sends nothing.
5. Environment isolation: run the preview build against the development backend: registration is refused (409). Notifications created on the dev backend never reach a production-installed app.
6. Sign out: the device row disappears; no more pushes to that phone. Revoke notification permission: app keeps working, no pushes.

## Known limitations

* Not verified on a physical device or emulator in this change (see the final report). 
* No custom small notification icon yet (`expo-notifications` plugin `icon`); Android falls back to the app icon silhouette.
* iOS not configured.
