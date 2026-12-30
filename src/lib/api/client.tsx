import axios from 'axios';
import Env from 'env';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { getAuthState } from '@/features/auth/use-auth-store';

/**
 * The API address comes from the environment (see env.ts / .env), never from code.
 * One runtime adjustment: inside the Android emulator "localhost" is the emulator itself, and
 * the host PC is reachable at 10.0.2.2, so a local API URL is mapped to that address.
 */
const LOOPBACK_HOST = /^(https?:\/\/)(?:localhost|127\.0\.0\.1)(?=[:/]|$)/i;

function getBaseURL() {
  const url = Env.EXPO_PUBLIC_API_URL;
  if (!url) {
    console.error('[api] EXPO_PUBLIC_API_URL is not configured. Check .env (EXPO_PUBLIC_API_URL_*).');
    return url;
  }
  if (Platform.OS === 'android' && !Device.isDevice)
    return url.replace(LOOPBACK_HOST, (_match, scheme: string) => `${scheme}10.0.2.2`);
  return url;
}

export const client = axios.create({
  baseURL: getBaseURL(),
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

client.interceptors.request.use((config) => {
  const token = getAuthState().token?.access;
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

client.interceptors.response.use(
  response => response,
  (error) => {
    const url: string = error?.config?.url ?? '';
    // Expired / invalid session on a protected endpoint -> force sign out.
    if (
      error?.response?.status === 401
      && !url.includes('/api/auth/login')
      && getAuthState().status === 'signIn'
    ) {
      getAuthState().signOut();
    }
    return Promise.reject(error);
  },
);

/**
 * Backend returns two shapes: `{ error }` (legacy) and `{ success, message, errors }`.
 * Normalise both into a human readable string.
 */
export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.') {
  const e = error as any;
  if (e?.code === 'ECONNABORTED') {
    return 'Request timed out. Please check your connection.';
  }
  if (e?.isAxiosError && !e.response) {
    return 'Cannot reach the server. Please check your internet connection.';
  }
  const data = e?.response?.data;
  if (data) {
    if (Array.isArray(data.errors) && data.errors.length > 0 && data.errors[0]?.message) {
      return data.errors.map((x: any) => x.message).join('\n');
    }
    if (typeof data.message === 'string' && data.message) {
      return data.message;
    }
    if (typeof data.error === 'string' && data.error) {
      return data.error;
    }
  }
  return e?.message || fallback;
}

/** Unwraps `{ success, data }` envelopes; passes raw payload shapes through. */
export function unwrap<T>(body: any): T {
  return body && typeof body === 'object' && 'success' in body && 'data' in body
    ? body.data
    : body;
}
