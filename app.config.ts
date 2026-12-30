import type { ConfigContext, ExpoConfig } from '@expo/config';

import type { AppIconBadgeConfig } from 'app-icon-badge/types';

import fs from 'node:fs';
import path from 'node:path';
import 'tsx/cjs';

// adding lint exception as we need to import tsx/cjs before env.ts is imported
// eslint-disable-next-line perfectionist/sort-imports
import Env from './env';

const appIconBadgeConfig: AppIconBadgeConfig = {
  // The badge (env banner + version ribbon) covers a large part of the logo, so it is only
  // used for tester "preview" builds. Development and production keep the clean icon.
  enabled: Env.EXPO_PUBLIC_APP_ENV === 'preview',
  badges: [
    {
      text: Env.EXPO_PUBLIC_APP_ENV,
      type: 'banner',
      color: 'white',
    },
    {
      text: Env.EXPO_PUBLIC_VERSION.toString(),
      type: 'ribbon',
      color: 'white',
    },
  ],
};

/**
 * Firebase client config for this environment (production / preview / development are three Android
 * apps in one Firebase project). Resolved from, in order:
 *   GOOGLE_SERVICES_JSON                   (EAS "file" variable: path injected at build time)
 *   ./firebase/google-services.<env>.json  (local, git-ignored)
 * Without a file the app still builds, but push notifications are not available in that build.
 */
function resolveGoogleServicesFile(): string | undefined {
  const candidates = [
    process.env.GOOGLE_SERVICES_JSON,
    `./firebase/google-services.${Env.EXPO_PUBLIC_APP_ENV}.json`,
  ].filter((p): p is string => !!p);
  const found = candidates.find(p => fs.existsSync(path.resolve(__dirname, p)));
  if (!found) {
    console.warn(`[firebase] No google-services.json for "${Env.EXPO_PUBLIC_APP_ENV}": push notifications will not work in this build.`);
    return undefined;
  }
  // Guard against wiring the wrong Firebase app (e.g. the production file in a preview build).
  try {
    const json = JSON.parse(fs.readFileSync(path.resolve(__dirname, found), 'utf8'));
    const packages: string[] = (json.client ?? []).map((c: any) => c?.client_info?.android_client_info?.package_name);
    if (!packages.includes(Env.EXPO_PUBLIC_PACKAGE)) {
      throw new Error(
        `[firebase] ${found} has no Android app "${Env.EXPO_PUBLIC_PACKAGE}" (found: ${packages.join(', ') || 'none'}). `
        + `Use the google-services.json of the ${Env.EXPO_PUBLIC_APP_ENV} app.`,
      );
    }
  }
  catch (e) {
    if (e instanceof SyntaxError)
      throw new Error(`[firebase] ${found} is not valid JSON.`);
    throw e;
  }
  return found;
}

const googleServicesFile = resolveGoogleServicesFile();

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: Env.EXPO_PUBLIC_NAME,
  description: `${Env.EXPO_PUBLIC_NAME} Mobile App`,
  // Expo account / EAS project are only needed for EAS cloud builds: set EXPO_OWNER and
  // EAS_PROJECT_ID in the environment (or run `eas init`). Local builds don't need them.
  ...(Env.EXPO_OWNER ? { owner: Env.EXPO_OWNER } : {}),
  scheme: Env.EXPO_PUBLIC_SCHEME,
  slug: 'wellfind-academic',
  version: Env.EXPO_PUBLIC_VERSION.toString(),
  orientation: 'portrait',
  icon: './assets/icon-logo-wellfind.png',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  updates: {
    fallbackToCacheTimeout: 0,
  },
  assetBundlePatterns: ['**/*'],
  ios: {
    supportsTablet: true,
    bundleIdentifier: Env.EXPO_PUBLIC_BUNDLE_ID,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  experiments: {
    typedRoutes: true,
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon-foreground.png',
      backgroundColor: '#101E37',
    },
    package: Env.EXPO_PUBLIC_PACKAGE,
    // Play Store needs a higher versionCode for every upload: ANDROID_VERSION_CODE=2 pnpm prebuild:production ...
    versionCode: Number(process.env.ANDROID_VERSION_CODE) || 1,
    // Not used by the app: keep them out of the Play Store listing (fewer permission questions in review).
    blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.WRITE_EXTERNAL_STORAGE'],
    ...(googleServicesFile ? { googleServicesFile } : {}),
  },
  web: {
    favicon: './assets/favicon.png',
    bundler: 'metro',
  },
  plugins: [
    [
      'expo-splash-screen',
      {
        backgroundColor: '#101D36',
        image: './assets/splash-icon.png',
        imageWidth: 150,
      },
    ],
    [
      'expo-font',
      {
        ios: {
          fonts: [
            'node_modules/@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf',
            'node_modules/@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf',
            'node_modules/@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf',
            'node_modules/@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf',
          ],
        },
        android: {
          fonts: [
            {
              fontFamily: 'Inter',
              fontDefinitions: [
                {
                  path: 'node_modules/@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf',
                  weight: 400,
                },
                {
                  path: 'node_modules/@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf',
                  weight: 500,
                },
                {
                  path: 'node_modules/@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf',
                  weight: 600,
                },
                {
                  path: 'node_modules/@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf',
                  weight: 700,
                },
              ],
            },
          ],
        },
      },
    ],
    'expo-router',
    '@react-native-google-signin/google-signin',
    [
      'expo-notifications',
      {
        color: '#0D9488',
        defaultChannel: 'wellfind-default',
      },
    ],
    [
      'expo-speech-recognition',
      {
        microphonePermission: 'Allow microphone access to dictate class summaries.',
        speechRecognitionPermission: 'Allow speech recognition to dictate class summaries.',
        androidSpeechServicePackages: ['com.google.android.googlequicksearchbox'],
      },
    ],
    ['app-icon-badge', appIconBadgeConfig],
    './plugins/with-release-signing',
    './plugins/with-release-minify',
    './plugins/with-optional-hardware',
    ['react-native-edge-to-edge'],
  ],
  extra: {
    ...(Env.EAS_PROJECT_ID ? { eas: { projectId: Env.EAS_PROJECT_ID } } : {}),
  },
});
