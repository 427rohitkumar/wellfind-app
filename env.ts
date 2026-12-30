import z from 'zod';

import packageJSON from './package.json';

/**
 * App environment + configuration.
 *
 * Nothing environment-specific (URLs, ids) is hard-coded in the app source. Values come from the
 * `.env` file (or from the shell / eas.json, which take priority):
 *
 *   EXPO_PUBLIC_APP_ENV              development | preview | production   (default: development)
 *   EXPO_PUBLIC_API_URL_DEVELOPMENT  API used when APP_ENV=development
 *   EXPO_PUBLIC_API_URL_PREVIEW      API used when APP_ENV=preview
 *   EXPO_PUBLIC_API_URL_PRODUCTION   API used when APP_ENV=production
 *   EXPO_PUBLIC_API_URL              optional override for every environment (put it in
 *                                    `.env.local`, e.g. your PC's LAN IP for a physical phone)
 *
 * Expo only inlines `process.env.EXPO_PUBLIC_*` when written out in full, so keep these literal.
 */
const APP_ENVS = ['development', 'preview', 'production'] as const;
type AppEnv = (typeof APP_ENVS)[number];

const envSchema = z.object({
  EXPO_PUBLIC_APP_ENV: z.enum(APP_ENVS),
  EXPO_PUBLIC_NAME: z.string(),
  EXPO_PUBLIC_SCHEME: z.string(),
  EXPO_PUBLIC_BUNDLE_ID: z.string(),
  EXPO_PUBLIC_PACKAGE: z.string(),
  EXPO_PUBLIC_VERSION: z.string(),
  EXPO_PUBLIC_API_URL: z.string().url(),

  // Only read by app.config.ts at build time, and only needed for EAS cloud builds.
  EXPO_OWNER: z.string().optional(),
  EAS_PROJECT_ID: z.string().optional(),
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: z.string().optional(),
});

const NAMES: Record<AppEnv, string> = {
  development: 'Wellfind (Dev)',
  preview: 'Wellfind (Preview)',
  production: 'Wellfind Academic',
};
const APP_ID = 'com.wellfind.academic';
const SCHEME = 'wellfindacademic';

// App identity per environment, so development / preview / production can be installed side by side.
const IDENTITY: Record<AppEnv, { id: string; scheme: string; name: string }> = {
  development: { id: APP_ID, scheme: SCHEME, name: NAMES.development },
  preview: { id: `${APP_ID}.preview`, scheme: `${SCHEME}-preview`, name: NAMES.preview },
  production: { id: APP_ID, scheme: SCHEME, name: NAMES.production },
};

function readAppEnv(): AppEnv {
  const value = process.env.EXPO_PUBLIC_APP_ENV?.trim() || 'development';
  if (!(APP_ENVS as readonly string[]).includes(value)) {
    throw new Error(
      `EXPO_PUBLIC_APP_ENV must be one of ${APP_ENVS.join(' | ')} (got "${value}").`,
    );
  }
  return value as AppEnv;
}

const APP_ENV = readAppEnv();

const API_URLS: Record<AppEnv, string | undefined> = {
  development: process.env.EXPO_PUBLIC_API_URL_DEVELOPMENT,
  preview: process.env.EXPO_PUBLIC_API_URL_PREVIEW,
  production: process.env.EXPO_PUBLIC_API_URL_PRODUCTION,
};

const API_URL = (process.env.EXPO_PUBLIC_API_URL || API_URLS[APP_ENV] || '')
  .trim()
  .replace(/\/+$/, '');

/** True for addresses that only work on the developer's own machine / network. */
function isLocalAddress(url: string) {
  const host = /^https?:\/\/([^/:?#]+)/i.exec(url)?.[1]?.toLowerCase() ?? '';
  return (
    host === 'localhost'
    || host === '0.0.0.0'
    || host === '10.0.2.2'
    || /^127\./.test(host)
    || /^10\./.test(host)
    || /^192\.168\./.test(host)
    || /^172\.(?:1[6-9]|2\d|3[01])\./.test(host)
    || host.endsWith('.local')
  );
}

// A release build that talks to localhost (or plain http) can never work for real users.
if (APP_ENV === 'production' && API_URL && (isLocalAddress(API_URL) || !/^https:\/\//i.test(API_URL))) {
  throw new Error(
    `Production API URL must be a public https URL, got "${API_URL}". `
    + `Set EXPO_PUBLIC_API_URL_PRODUCTION in .env.`,
  );
}

const _env: z.infer<typeof envSchema> = {
  EXPO_PUBLIC_APP_ENV: APP_ENV,
  EXPO_PUBLIC_NAME: IDENTITY[APP_ENV].name,
  EXPO_PUBLIC_SCHEME: IDENTITY[APP_ENV].scheme,
  EXPO_PUBLIC_BUNDLE_ID: IDENTITY[APP_ENV].id,
  EXPO_PUBLIC_PACKAGE: IDENTITY[APP_ENV].id,
  EXPO_PUBLIC_VERSION: process.env.EXPO_PUBLIC_VERSION?.trim() || packageJSON.version,
  EXPO_PUBLIC_API_URL: API_URL,
  EXPO_OWNER: process.env.EXPO_OWNER,
  EAS_PROJECT_ID: process.env.EAS_PROJECT_ID,
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || undefined,
};

/**
 * app.config.ts (read by the Expo CLI in Node, sometimes before `.env` is loaded) also imports this
 * file. Only report a missing / invalid configuration where it matters: inside the running app,
 * or when a strict check was asked for (`prebuild:*` scripts).
 */
const IN_CONFIG_CONTEXT = typeof window === 'undefined' && typeof navigator === 'undefined';

function validate(env: z.infer<typeof envSchema>) {
  const parsed = envSchema.safeParse(env);
  if (parsed.success)
    return parsed.data;
  if (IN_CONFIG_CONTEXT && process.env.STRICT_ENV_VALIDATION !== '1')
    return env;

  const message
    = `Invalid environment (APP_ENV=${APP_ENV}): ${JSON.stringify(parsed.error.flatten().fieldErrors)}\n`
      + `Check the EXPO_PUBLIC_API_URL_* values in .env (restart Expo with -c after changing it).`;
  // `prebuild:*` scripts set STRICT_ENV_VALIDATION=1 so a bad config fails the build.
  if (process.env.STRICT_ENV_VALIDATION === '1')
    throw new Error(message);
  console.error(message);
  return env;
}

const Env = validate(_env);

export default Env;
