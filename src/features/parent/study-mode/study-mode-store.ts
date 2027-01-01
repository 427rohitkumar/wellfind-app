import { getItem, setItem } from '@/lib/storage';

const PIN_KEY = 'parent_study_mode_pin_v1';
const LAST_SESSION_KEY = 'parent_study_mode_last_session_v1';
const ACTIVE_SESSION_KEY = 'parent_study_mode_active_v1';

export type StudySessionSummary = {
  durationMin: number;
  targetMin: number | null;
  completedAt: string;
  leftAppCount: number;
  awaySeconds: number;
};

export type ActiveStudySession = {
  demoRequestId: number | null;
  targetMin: number | null;
  startedAt: number;
};

type StoredPinRecord = {
  salt: string;
  hash: string;
};

function simpleSaltedHash(pin: string, salt: string): string {
  const input = `${salt}:${pin}:wellfind-study`;
  let h1 = 0xDEADBEEF;
  let h2 = 0x41C6CE57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function isValidFourDigitPin(pin: string): boolean {
  return /^\d{4}$/.test(pin.trim());
}

export function hasStudyPin(): boolean {
  const rec = getItem<StoredPinRecord>(PIN_KEY);
  return Boolean(rec?.salt && rec?.hash);
}

export async function saveStudyPin(pin: string): Promise<void> {
  const clean = pin.trim();
  if (!isValidFourDigitPin(clean)) {
    throw new Error('PIN must be exactly 4 digits.');
  }
  const salt = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const hash = simpleSaltedHash(clean, salt);
  await setItem<StoredPinRecord>(PIN_KEY, { salt, hash });
}

export function verifyStudyPin(pin: string): boolean {
  const rec = getItem<StoredPinRecord>(PIN_KEY);
  if (!rec?.salt || !rec?.hash)
    return false;
  return simpleSaltedHash(pin.trim(), rec.salt) === rec.hash;
}

export async function startActiveStudySession(demoRequestId: number | null, targetMin: number | null): Promise<ActiveStudySession> {
  const session: ActiveStudySession = {
    demoRequestId,
    targetMin,
    startedAt: Date.now(),
  };
  await setItem<ActiveStudySession>(ACTIVE_SESSION_KEY, session);
  return session;
}

export function getActiveStudySession(): ActiveStudySession | null {
  return getItem<ActiveStudySession>(ACTIVE_SESSION_KEY);
}

export async function finishActiveStudySession(summary: StudySessionSummary): Promise<void> {
  await setItem<StudySessionSummary>(LAST_SESSION_KEY, summary);
  await setItem<ActiveStudySession | null>(ACTIVE_SESSION_KEY, null);
}

export function getLastStudySession(): StudySessionSummary | null {
  return getItem<StudySessionSummary>(LAST_SESSION_KEY);
}

export function formatStudySessionSummary(session: StudySessionSummary): string {
  const focusPart = session.targetMin
    ? `Focused ${session.durationMin}/${session.targetMin} min`
    : `Focused ${session.durationMin} min`;
  const awayPart = session.leftAppCount === 0
    ? 'Zero distractions'
    : `Left app ${session.leftAppCount} ${session.leftAppCount === 1 ? 'time' : 'times'}`;
  return `${focusPart} · ${awayPart}`;
}
