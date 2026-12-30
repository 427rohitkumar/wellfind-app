import { create } from 'zustand';

import { getItem, storage } from '@/lib/storage';

const TEACHER_SEEN_KEY = 'wf_seen_teacher_requests_v1';
const PARENT_SEEN_KEY = 'wf_seen_parent_requests_v1';

type MinimalRequest = {
  id: number | string;
  status?: string | null;
  bookingStatus?: string | null;
  initiatedBy?: string | null;
  agreedMonthlyFee?: number | null;
  parentFeeConfirmed?: boolean | null;
};

function readSeenIds(key: string): string[] {
  try {
    const val = getItem<string[]>(key);
    return Array.isArray(val) ? val.map(String) : [];
  }
  catch {
    return [];
  }
}

function writeSeenIds(key: string, ids: string[]) {
  try {
    // Cap list to keep MMKV tiny
    storage.set(key, JSON.stringify(ids.slice(-300)));
  }
  catch {
    // ignore storage errors
  }
}

function isTeacherRequestBadgeable(r: MinimalRequest): boolean {
  if (r.status === 'declined' || r.status === 'cancelled')
    return false;
  if (r.bookingStatus === 'confirmed' && (!r.agreedMonthlyFee || Boolean(r.parentFeeConfirmed)))
    return false;
  return true;
}

function isParentRequestBadgeable(r: MinimalRequest): boolean {
  if (r.status === 'declined' || r.status === 'cancelled')
    return false;
  // Count incoming requests from teachers that are pending, or accepted/confirmed updates awaiting parent action
  if (r.initiatedBy === 'teacher' && r.status === 'pending')
    return true;
  if (r.bookingStatus === 'confirmed' && r.agreedMonthlyFee && !r.parentFeeConfirmed)
    return true;
  return false;
}

type RequestBadgeState = {
  teacherSeenIds: string[];
  parentSeenIds: string[];
  teacherRequests: MinimalRequest[];
  parentRequests: MinimalRequest[];
  teacherBadgeCount: number;
  parentBadgeCount: number;
  syncTeacherRequests: (list: MinimalRequest[]) => void;
  markTeacherRequestSeen: (id: number | string) => void;
  syncParentRequests: (list: MinimalRequest[]) => void;
  markParentRequestSeen: (id: number | string) => void;
};

function computeCount(list: MinimalRequest[], seenIds: string[], check: (r: MinimalRequest) => boolean): number {
  const seenSet = new Set(seenIds);
  return list.filter(r => check(r) && !seenSet.has(String(r.id))).length;
}

const initialTeacherSeen = readSeenIds(TEACHER_SEEN_KEY);
const initialParentSeen = readSeenIds(PARENT_SEEN_KEY);

export const useRequestBadgeStore = create<RequestBadgeState>((set, get) => ({
  teacherSeenIds: initialTeacherSeen,
  parentSeenIds: initialParentSeen,
  teacherRequests: [],
  parentRequests: [],
  teacherBadgeCount: 0,
  parentBadgeCount: 0,

  syncTeacherRequests: (list) => {
    const seen = get().teacherSeenIds;
    set({
      teacherRequests: list,
      teacherBadgeCount: computeCount(list, seen, isTeacherRequestBadgeable),
    });
  },

  markTeacherRequestSeen: (id) => {
    const sid = String(id);
    const prev = get().teacherSeenIds;
    if (prev.includes(sid))
      return;
    const next = [...prev, sid];
    writeSeenIds(TEACHER_SEEN_KEY, next);
    set({
      teacherSeenIds: next,
      teacherBadgeCount: computeCount(get().teacherRequests, next, isTeacherRequestBadgeable),
    });
  },

  syncParentRequests: (list) => {
    const seen = get().parentSeenIds;
    set({
      parentRequests: list,
      parentBadgeCount: computeCount(list, seen, isParentRequestBadgeable),
    });
  },

  markParentRequestSeen: (id) => {
    const sid = String(id);
    const prev = get().parentSeenIds;
    if (prev.includes(sid))
      return;
    const next = [...prev, sid];
    writeSeenIds(PARENT_SEEN_KEY, next);
    set({
      parentSeenIds: next,
      parentBadgeCount: computeCount(get().parentRequests, next, isParentRequestBadgeable),
    });
  },
}));
