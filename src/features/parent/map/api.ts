import { client } from '@/lib/api/client';

export type AvailabilityColor = 'green' | 'yellow' | 'red';

export type TeacherReviewItem = {
  parentName: string;
  rating: number;
  comment: string;
  createdAt: string | null;
};

export type MapTeacherItem = {
  id: number;
  name: string;
  gender: string | null;
  avatar?: string | null;
  qualification: string | null;
  qualificationVerified?: boolean;
  experienceYears: string | null;
  primarySubject: string | null;
  classLevels: string | null;
  boards: string | null;
  availability: string | null;
  expectedMonthlyFee: string | null;
  teachingSchedule: string | null;
  classFeeMatrix?: Array<{ studentClass: string; board: string; monthlyFee: number }>;
  matchedMonthlyFee: number | null;
  saasOptIn?: boolean;
  saasAddonFee?: number;
  sampleVideoUrl?: string | null;
  teachingHighlight?: string | null;
  ratingAvg?: number;
  reviewCount?: number;
  attendancePercent?: number;
  demoDays?: number;
  reliabilityLabel?: string;
  reviews?: TeacherReviewItem[];
  locality: string | null;
  latitude?: number;
  longitude?: number;
  distanceKm: number;
  isExactMatch: boolean;
  activeStudentsCount: number;
  availabilityColor: AvailabilityColor;
  teachingMode?: 'offline' | 'online' | 'both';
  matchPercent?: number;
  subjects?: string | null;
  board?: string | null;
  studentClass?: string | null;
};

export type TeacherMapResponse = {
  mode?: 'offline' | 'online';
  center: { latitude: number; longitude: number; locality: string | null } | null;
  radiusKm: number;
  requirement: any | null;
  teachers: MapTeacherItem[];
};

export function resolveDemoDays(raw?: number | null): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0)
    return Math.round(raw);
  return 2;
}

export function confirmDemoLabel(days?: number | null): string {
  const n = resolveDemoDays(days);
  return n > 0 ? `Confirm ${n}-Day Demo` : 'Confirm Request';
}

export function sendDemoLabel(days?: number | null): string {
  const n = resolveDemoDays(days);
  return n > 0 ? `Send ${n}-Day Demo Request` : 'Send Request';
}

export async function fetchTeacherMap(radiusKm = 2.5, mode: 'offline' | 'online' = 'offline') {
  const { data } = await client.get<TeacherMapResponse>('/api/parent/teachers/map', {
    params: mode === 'online' ? { mode: 'online' } : { radiusKm, mode: 'offline' },
  });
  return data;
}

export type DemoRequestItem = {
  id: number;
  initiatedBy?: 'parent' | 'teacher';
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  bookingStatus?: 'none' | 'parent_booked' | 'confirmed' | 'declined';
  parentBookedAt?: string | null;
  confirmedAt?: string | null;
  classStartedAt?: string | null;
  agreedMonthlyFee?: number | null;
  parentFeeConfirmed?: boolean;
  parentFeeConfirmedAt?: string | null;
  trackingMode?: 'basic' | 'smart';
  smartTrackingEnabled?: boolean;
  smartTrackingRequestedBy?: 'none' | 'teacher' | 'parent';
  baseMonthlyFee?: number | null;
  saasAddonFee?: number;
  suggestedMonthlyFee?: number | null;
  preferredSlot?: string;
  teacherNote?: string;
  createdAt?: string;
  demoDays?: number;
  teacher: number | {
    id: number;
    name?: string;
    gender?: string | null;
    avatar?: string | null;
    mobile?: string;
    demoDays?: number;
    locality?: string | null;
    primarySubject?: string | null;
    expectedMonthlyFee?: string | null;
    classLevels?: string | null;
    boards?: string | null;
    qualification?: string | null;
    experienceYears?: string | null;
    teachingSchedule?: string | null;
    teachingHighlight?: string | null;
    sampleVideoUrl?: string | null;
    ratingAvg?: number;
    reviewCount?: number;
    attendancePercent?: number;
    qualificationVerified?: boolean;
    saasOptIn?: boolean;
  };
};

export async function fetchParentDemoRequests() {
  const { data } = await client.get<{ requests: DemoRequestItem[] }>('/api/parent/demo-requests');
  return data.requests;
}

export async function createParentDemoRequest(input: {
  teacherId: number;
  preferredSlot?: string;
  trackingMode?: 'basic' | 'smart';
}) {
  const { data } = await client.post<{ message: string; request: DemoRequestItem }>(
    '/api/parent/demo-requests',
    input,
  );
  return data;
}

export async function bookTeacherRequest(requestId: number) {
  const { data } = await client.post<{ message: string; request: DemoRequestItem }>(
    `/api/parent/demo-requests/${requestId}/book`,
    {},
  );
  return data;
}

export async function updateTuitionDetails(
  requestId: number,
  input: { classStartedAt?: string; agreedMonthlyFee?: number },
) {
  const { data } = await client.patch<{
    message: string;
    request: { id: number; classStartedAt: string | null; agreedMonthlyFee: number | null };
  }>(`/api/demo-requests/${requestId}/tuition-details`, input);
  return data;
}

export type OsrmRouteInfo = {
  distanceKm: number;
  durationMin: number;
  routeCoords: Array<[number, number]>;
};

export async function fetchOsrmRoute(input: {
  fromLat: number;
  fromLng: number;
  toLat: number;
  toLng: number;
}): Promise<OsrmRouteInfo | null> {
  const { fromLat, fromLng, toLat, toLng } = input;
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    if (!res.ok)
      return null;
    const json = (await res.json()) as any;
    const route = json?.routes?.[0];
    if (!route || typeof route.distance !== 'number')
      return null;
    const coords: Array<[number, number]> = Array.isArray(route.geometry?.coordinates)
      ? route.geometry.coordinates.map((pt: [number, number]) => [pt[1], pt[0]])
      : [];
    return {
      distanceKm: Math.round((route.distance / 1000) * 100) / 100,
      durationMin: Math.max(1, Math.round((route.duration ?? 0) / 60)),
      routeCoords: coords,
    };
  }
  catch {
    return null;
  }
}

export async function updateParentDemoRequest(
  requestId: number,
  action: 'cancel' | 're_request' | 'accept' | 'decline' | 'confirm_fee',
  reason?: string,
): Promise<{ message: string; status: string }> {
  const { data } = await client.patch<{ message: string; status: string }>(
    `/api/parent/demo-requests/${requestId}`,
    reason ? { action, reason } : { action },
  );
  return data;
}

export function toMapTeacherFromRequest(item: DemoRequestItem): MapTeacherItem | null {
  if (typeof item.teacher !== 'object' || !item.teacher)
    return null;
  const t = item.teacher;
  return {
    id: t.id,
    name: t.name || `Teacher #${t.id}`,
    gender: null,
    availability: 'available',
    latitude: 0,
    longitude: 0,
    distanceKm: 0,
    locality: t.locality || null,
    primarySubject: t.primarySubject || null,
    classLevels: t.classLevels || null,
    boards: t.boards || null,
    qualification: t.qualification || null,
    experienceYears: t.experienceYears || null,
    expectedMonthlyFee: t.expectedMonthlyFee || null,
    matchedMonthlyFee: null,
    teachingSchedule: t.teachingSchedule || null,
    teachingHighlight: t.teachingHighlight || null,
    sampleVideoUrl: t.sampleVideoUrl || null,
    ratingAvg: t.ratingAvg ?? 0,
    reviewCount: t.reviewCount ?? 0,
    attendancePercent: t.attendancePercent ?? 100,
    reliabilityLabel: 'Reliable',
    reviews: [],
    qualificationVerified: Boolean(t.qualificationVerified),
    saasOptIn: Boolean(t.saasOptIn),
    isExactMatch: false,
    activeStudentsCount: 0,
    availabilityColor: 'green',
  };
}

export type TeacherReviewsResponse = {
  ratingAvg: number;
  reviewCount: number;
  breakdown: Record<'5' | '4' | '3' | '2' | '1', number>;
  reviews: Array<{
    parentName: string;
    rating: number;
    comment: string;
    createdAt: string | null;
  }>;
  canReview: boolean;
  eligibilityReason: string | null;
};

export async function fetchTeacherReviews(teacherId: number): Promise<TeacherReviewsResponse> {
  const { data } = await client.get<TeacherReviewsResponse>(
    `/api/parent/teachers/${teacherId}/reviews`,
  );
  return data;
}

export async function submitTeacherReview(
  teacherId: number,
  input: { rating: number; comment: string },
): Promise<TeacherReviewsResponse & { message: string }> {
  const { data } = await client.post<TeacherReviewsResponse & { message: string }>(
    `/api/parent/teachers/${teacherId}/reviews`,
    input,
  );
  return data;
}
