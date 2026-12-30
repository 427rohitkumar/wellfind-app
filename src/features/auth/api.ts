import type { AuthUser } from '@/lib/auth/utils';

import { client } from '@/lib/api/client';

export type LoginResponse = {
  message: string;
  token: string;
  user: AuthUser;
};

export async function loginRequest(email: string, password: string, rememberMe = true) {
  const { data } = await client.post<LoginResponse>('/api/auth/login', {
    email: email.trim(),
    password,
    rememberMe,
  });
  return data;
}

export async function logoutRequest() {
  try {
    await client.post('/api/auth/logout');
  }
  catch {
    // Stateless JWT: the client discards the token regardless.
  }
}

export async function fetchMe() {
  const { data } = await client.get<{ user: AuthUser }>('/api/auth/me');
  return data.user;
}

export async function forgotPasswordRequest(email: string) {
  const { data } = await client.post<{ message: string }>('/api/auth/forgot-password', {
    email: email.trim(),
  });
  return data;
}

export async function verifyOtpRequest(email: string, otp: string) {
  const { data } = await client.post<{
    message: string;
    resetAuthToken: string;
    resetAuthExpiresAt: string;
  }>('/api/auth/verify-otp', { email: email.trim(), otp });
  return data;
}

export async function resetPasswordRequest(resetAuthToken: string, password: string) {
  const { data } = await client.post<{ message: string }>('/api/auth/reset-password', {
    resetAuthToken,
    password,
  });
  return data;
}

export type SendPhoneOtpResponse = {
  message: string;
  phone: string;
  isNewUser: boolean;
  otpLength: number;
  mode: 'static' | '2factor' | 'smtp';
  expiresInSeconds: number;
};

export type VerifyPhoneOtpResponse = {
  message: string;
  isNewUser: boolean;
  needsRole: boolean;
  signupToken?: string;
  phone?: string;
  token?: string;
  user?: AuthUser;
};

export async function sendPhoneOtpRequest(phone: string) {
  const { data } = await client.post<SendPhoneOtpResponse>('/api/auth/phone/send-otp', {
    phone: phone.trim(),
  });
  return data;
}

export async function verifyPhoneOtpRequest(input: {
  phone: string;
  otp?: string;
  signupToken?: string;
  role?: 'teacher' | 'student';
  fullName?: string;
}) {
  const { data } = await client.post<VerifyPhoneOtpResponse>('/api/auth/phone/verify-otp', input);
  return data;
}

export type CheckPhoneResponse = {
  type?: 'phone' | 'email';
  phone: string;
  exists: boolean;
  hasMpin: boolean;
  authProvider?: string | null;
};

export type GoogleAuthResponse = {
  message: string;
  isNewUser: boolean;
  needsRole: boolean;
  signupToken?: string;
  email?: string;
  name?: string | null;
  token?: string;
  user?: AuthUser;
};

export async function googleAuthRequest(input: {
  idToken?: string;
  signupToken?: string;
  role?: 'teacher' | 'student';
  fullName?: string;
}) {
  const { data } = await client.post<GoogleAuthResponse>('/api/auth/google', input);
  return data;
}

export async function checkPhoneStatusRequest(phone: string) {
  const { data } = await client.post<CheckPhoneResponse>('/api/auth/phone/check', {
    phone: phone.trim(),
  });
  return data;
}

export async function loginWithMpinRequest(phone: string, mpin: string) {
  const { data } = await client.post<LoginResponse>('/api/auth/phone/login-mpin', {
    phone: phone.trim(),
    mpin,
  });
  return data;
}

export async function setMpinRequest(mpin: string, token: string) {
  const { data } = await client.post<{ message: string; hasMpin: boolean }>(
    '/api/auth/phone/set-mpin',
    { mpin },
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return data;
}

export async function addAppRoleRequest(role: 'teacher' | 'student', token?: string) {
  const { data } = await client.post<{ added: boolean; role: 'teacher' | 'student'; user: AuthUser }>(
    '/api/auth/me/add-app-role',
    { role },
    token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
  );
  return data;
}
