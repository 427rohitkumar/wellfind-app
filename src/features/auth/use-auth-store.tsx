import type { AuthUser, TokenType } from '@/lib/auth/utils';

import { create } from 'zustand';
import { unregisterDevice } from '@/features/notifications/device';
import { clearAllCachedData } from '@/lib/api/query-client';
import {
  getStoredUser,
  getToken,
  removeStoredUser,
  removeToken,
  setStoredUser,
  setToken,
} from '@/lib/auth/utils';
import { createSelectors } from '@/lib/utils';

type AuthState = {
  token: TokenType | null;
  user: AuthUser | null;
  status: 'idle' | 'signOut' | 'signIn';
  signIn: (data: TokenType, user: AuthUser, rememberMe?: boolean) => void;
  signOut: () => void;
  setUser: (user: AuthUser) => void;
  hydrate: () => void;
};

const _useAuthStore = create<AuthState>((set, get) => ({
  status: 'idle',
  token: null,
  user: null,
  signIn: (token, user, rememberMe = true) => {
    if (rememberMe) {
      setToken(token);
      setStoredUser(user);
    }
    else {
      removeToken();
      removeStoredUser();
    }
    set({ status: 'signIn', token, user });
  },
  setUser: (user) => {
    setStoredUser(user);
    set({ user });
  },
  signOut: () => {
    // Stop pushes to this phone for the user who is leaving (needs the token that is about to be cleared).
    const access = get().token?.access;
    if (access)
      void unregisterDevice(access).catch(() => undefined);
    removeToken();
    removeStoredUser();
    // Cached server data belongs to the user who is leaving: never show it to the next one.
    clearAllCachedData();
    set({ status: 'signOut', token: null, user: null });
  },
  hydrate: () => {
    try {
      const userToken = getToken();
      const user = getStoredUser();
      if (userToken !== null && user !== null) {
        set({ status: 'signIn', token: userToken, user });
      }
      else {
        get().signOut();
      }
    }
    catch (e) {
      console.error(e);
      get().signOut();
    }
  },
}));

export const useAuthStore = createSelectors(_useAuthStore);

export const signOut = () => _useAuthStore.getState().signOut();
export function signIn(token: TokenType, user: AuthUser, rememberMe = true) {
  return _useAuthStore.getState().signIn(token, user, rememberMe);
}
export const hydrateAuth = () => _useAuthStore.getState().hydrate();
export const getAuthState = () => _useAuthStore.getState();
