import { getItem, removeItem, setItem } from '@/lib/storage';

const TOKEN = 'token';
const USER = 'auth-user';

export type UserRole = 'super_admin' | 'admin' | 'teacher' | 'student';

export type AuthUser = {
  id: number;
  email: string;
  phone?: string | null;
  role: UserRole | string;
  roles?: string[];
  lookingFor?: 'child' | 'self';
  hasMpin?: boolean;
  status?: string;
  name?: string;
  avatar?: string | null;
  permissions?: Record<string, 'read' | 'write'>;
};

export type TokenType = {
  access: string;
  refresh?: string;
};

export const getToken = () => getItem<TokenType>(TOKEN);
export const removeToken = () => removeItem(TOKEN);
export const setToken = (value: TokenType) => setItem<TokenType>(TOKEN, value);

export const getStoredUser = () => getItem<AuthUser>(USER);
export const setStoredUser = (value: AuthUser) => setItem<AuthUser>(USER, value);
export const removeStoredUser = () => removeItem(USER);

export const STAFF_ROLES = [
  'super_admin',
  'admin',
  'operations_manager',
  'student_counselor',
  'teacher_coordinator',
  'finance_manager',
  'marketing_analyst',
  'support_executive',
];

export function isAdminRole(role?: string | null) {
  return !!role && STAFF_ROLES.includes(role);
}

export function isParentStudentRole(role?: string | null) {
  return role === 'student';
}
