import { client } from '@/lib/api/client';

export type ClassFeeEntry = {
  studentClass: string;
  board: string;
  monthlyFee: number;
};

export type TeachingScheduleType = 'mon_fri' | 'mon_sat' | 'mon_sun' | 'alternate';
export type TeachingModeType = 'offline' | 'online' | 'both';

export type TeacherKycState = {
  status?: 'not_submitted' | 'pending_review' | 'verified' | 'rejected';
  aadhaarStatus?: string;
  qualificationStatus?: string;
  reviewNotes?: string;
};

export type TeacherOnboardingProfile = {
  id?: number;
  name?: string;
  email?: string;
  mobile?: string;
  gender?: 'male' | 'female' | 'other';
  qualification?: string;
  experienceYears?: string;
  primarySubject?: string;
  classLevels?: string;
  boards?: string;
  availability?: string;
  expectedMonthlyFee?: string;
  teachingSchedule?: TeachingScheduleType;
  teachingMode?: TeachingModeType;
  classFeeMatrix?: ClassFeeEntry[];
  saasOptIn?: boolean;
  saasAddonFee?: number;
  sampleVideoUrl?: string;
  teachingHighlight?: string;
  locality?: string;
  latitude?: number | null;
  longitude?: number | null;
  locationAddress?: string;
  serviceRadiusKm?: number;
  applicantNotes?: string;
  planType?: '6_months' | '1_year';
  isLiveOnMap?: boolean;
  kyc?: TeacherKycState;
};

export async function fetchTeacherOnboarding() {
  const { data } = await client.get<{ profile: TeacherOnboardingProfile | null }>('/api/teachers/me/onboarding');
  return data.profile;
}

export async function saveTeacherOnboarding(payload: TeacherOnboardingProfile) {
  const { data } = await client.post<{ message: string; profile: TeacherOnboardingProfile }>(
    '/api/teachers/me/onboarding',
    payload,
  );
  return data;
}

export type PlanOrderResponse = {
  mode: 'razorpay' | 'test_bypass';
  keyId?: string;
  planType: '6_months' | '1_year';
  amountInr: number;
  label: string;
  orderId: string;
};

export async function createTeacherPlanOrder(planType: '6_months' | '1_year') {
  const { data } = await client.post<PlanOrderResponse>('/api/teachers/me/plan/order', { planType });
  return data;
}

export async function verifyTeacherPlanPayment(input: {
  planType: '6_months' | '1_year';
  orderId: string;
  paymentId?: string;
  signature?: string;
}) {
  const { data } = await client.post<{ message: string; profile: TeacherOnboardingProfile }>(
    '/api/teachers/me/plan/verify',
    input,
  );
  return data;
}

export async function uploadTeacherKycDoc(
  field: 'aadhaarDocument' | 'qualificationDocument',
  asset: { uri: string; name?: string | null; mimeType?: string | null },
  onProgress?: (percent: number) => void,
) {
  const form = new FormData();
  form.append('field', field);
  form.append('file', {
    uri: asset.uri,
    name: asset.name || `${field}.jpg`,
    type: asset.mimeType || 'image/jpeg',
  } as unknown as Blob);
  const { data } = await client.post<{ message: string; kyc: TeacherKycState }>(
    '/api/teachers/me/kyc',
    form,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (evt) => {
        if (!onProgress)
          return;
        const total = evt.total || 0;
        if (total > 0) {
          onProgress(Math.min(100, Math.round((evt.loaded / total) * 100)));
        }
      },
    },
  );
  return data;
}

export type ParentPopulationPin = {
  id: number;
  studentName?: string;
  latitude?: number;
  longitude?: number;
  dotColor: 'green' | 'orange' | 'red';
  assignedAt?: string | null;
  requesterType: 'Parent' | 'Student';
  studentClass: string;
  board: string;
  subjects: string;
  preferredTiming: string;
  budgetRange: string;
  locality: string;
  distanceKm: number;
  matchPercent?: number;
  teachingMode?: TeachingModeType;
  canRequest?: boolean;
  existingRequest?: {
    id: number;
    status: 'pending' | 'accepted' | 'declined' | 'cancelled' | string;
    initiatedBy: 'parent' | 'teacher';
  } | null;
};

export async function sendTeacherDemoRequest(input: {
  requirementId: number;
  preferredSlot?: string;
  teacherNote?: string;
}) {
  const { data } = await client.post<{ message: string; request: { id: number; status: string } }>(
    '/api/teachers/me/demo-requests',
    input,
  );
  return data;
}

export type TeacherAreaOverview = {
  mode?: 'offline' | 'online';
  center: { latitude?: number; longitude?: number; locality: string; radiusKm: number };
  activeParentsCount: number;
  nearbyTeachersCount: number;
  demandLevel: 'Low' | 'Medium' | 'High';
  parentPins: ParentPopulationPin[];
  teacherPins: Array<{ latitude?: number; longitude?: number; name: string }>;
  topNearbyTeachers: Array<{
    id: number;
    name: string;
    primarySubject: string | null;
    experienceYears: string | null;
    distanceKm: number;
  }>;
};

export async function fetchTeacherAreaOverview(mode: 'offline' | 'online' = 'offline') {
  const { data } = await client.get<TeacherAreaOverview>('/api/teachers/me/area-overview', {
    params: { mode },
  });
  return data;
}
