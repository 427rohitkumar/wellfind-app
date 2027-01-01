import { client } from '@/lib/api/client';
import { getToken } from '@/lib/auth/utils';

export type SmartAttachment = {
  title: string;
  url: string;
  kind: 'photo' | 'pdf' | 'note';
  uploadedAt?: string;
};

export type DailySessionItem = {
  id: number;
  sessionDate: string;
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'late';
  checkInAt?: string | null;
  checkOutAt?: string | null;
  durationMinutes?: number | null;
  distanceMeters?: number | null;
  proximityVerified?: boolean;
  isLate?: boolean;
  lateMinutes?: number;
  topicCovered?: string | null;
  homeworkAssigned?: string | null;
  focusLevel?: 'high' | 'medium' | 'needs_attention' | null;
  teacherRemarks?: string | null;
  homeworkDone?: boolean;
  voiceSummaryUrl?: string | null;
  sessionMode?: 'offline' | 'online';
  meetingLink?: string | null;
  attachments?: SmartAttachment[] | null;
};

export type TimetableDayItem = {
  dateKey: string;
  dayLabel: string;
  isClassDay: boolean;
  slot: string;
  isToday: boolean;
  reminderMinutesBefore: number;
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'off';
};

export type SyllabusItem = {
  id: number;
  board?: string | null;
  studentClass?: string | null;
  subject: string;
  chapterTitle: string;
  status: 'not_started' | 'in_progress' | 'completed';
  progressPercent: number;
  teacherChecked?: boolean;
  teacherCheckedAt?: string | null;
  studentChecked?: boolean;
  studentCheckedAt?: string | null;
  notes?: string | null;
};

export type TestItem = {
  id: number;
  title: string;
  subject: string;
  chapterTitle?: string | null;
  testType: 'weekly' | 'monthly' | 'chapter' | 'mock';
  testDate: string;
  marksObtained: number;
  maxMarks: number;
  percentage: number;
  grade: string;
  isWeakTopic: boolean;
  trend?: 'up' | 'down' | 'flat' | 'first';
  trendDelta?: number;
  teacherRemarks?: string | null;
};

export type WeakTopicItem = {
  testId: number;
  subject: string;
  chapterTitle: string;
  percentage: number;
  grade: string;
  testDate: string;
};

export type FeePaymentItem = {
  id: number;
  monthKey: string;
  amountPaid: number;
  paymentMethod: 'cash' | 'upi' | 'bank' | 'online';
  status: 'pending' | 'partial' | 'paid';
  receiptNumber: string;
  referenceNote?: string | null;
  paidAt?: string | null;
  markedByRole: 'teacher' | 'parent';
  parentConfirmed?: boolean;
  teacherConfirmed?: boolean;
};

export type ScheduleRequestItem = {
  id: number;
  requestedByRole: 'teacher' | 'parent';
  requestType: 'leave' | 'reschedule' | 'extra_class';
  originalDate?: string | null;
  requestedDate: string;
  requestedSlot?: string | null;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  responseNote?: string | null;
};

export type BillingCycleInfo = {
  isAnchored: boolean;
  cycleStartDate: string;
  cycleEndDate: string;
  nextDueDate: string;
  cycleKey: string;
  daysRemaining: number;
};

export type DemoTrialInfo = {
  demoDays: number;
  demoDatesCompleted: string[];
  demoCount: number;
  firstDemoDate: string | null;
  lastDemoDate: string | null;
  demoStartDate: string | null;
  demoEndDate: string | null;
  isInDemo: boolean;
  daysElapsed: number;
  daysRemaining: number;
};

export type ProratedAddonInfo = {
  fullAddonFee: number;
  proratedAddonFee: number;
  remainingDays: number;
  totalCycleDays: number;
  switchDate: string;
  cycleStartDate: string;
  cycleEndDate: string;
  nextDueDate: string;
  isProrated: boolean;
};

export type TeacherDirectQrInfo = {
  methodType: 'upi' | 'bank';
  accountHolderName: string;
  upiId: string | null;
  qrCodeUrl: string | null;
  bankName: string | null;
  ifscCode: string | null;
};

export type SmartTrackingEntitlement = {
  enabled: boolean;
  trackingMode: 'basic' | 'smart';
  paymentChannel: 'wellfind_online' | 'teacher_direct_qr';
  teacherOffersSmartTracking: boolean;
  status: 'normal_study' | 'inactive' | 'active' | 'paused' | 'payment_required' | 'demo_trial';
  baseMonthlyFee: number;
  monthlyAddonFee: number;
  finalMonthlyFee: number;
  smartMonthlyTotal: number;
  paidForCurrentCycle: boolean;
  billingCycle: BillingCycleInfo;
  demoTrial: DemoTrialInfo;
  proration: ProratedAddonInfo;
  teacherDirectQr: TeacherDirectQrInfo | null;
  cancellationWindow?: {
    canCancelNow: boolean;
    windowStartDate: string | null;
    windowEndDate: string | null;
    daysLeftInWindow: number;
    autoRenews: boolean;
    message: string;
  };
  requestedBy: 'none' | 'teacher' | 'parent';
  requestedAt: string | null;
  activatedAt: string | null;
  switchedAt: string | null;
  source: 'advance_payment' | 'demo_trial' | 'student' | 'teacher_optin' | 'normal_study' | 'none';
};

export type SmartTrackingOverview = {
  role: 'teacher' | 'parent' | 'admin';
  monthKey: string;
  todayKey: string;
  entitlement: SmartTrackingEntitlement;
  tuition: {
    id: number;
    studentName: string;
    studentClass: string;
    board: string;
    locality: string;
    teacherName: string;
    subject: string;
    teachingSchedule: string;
    preferredSlot: string;
    agreedMonthlyFee: number;
    saasOptIn: boolean;
    classMode?: 'offline' | 'online' | 'both';
    defaultMeetingLink?: string | null;
    classStartedAt: string | null;
    hasStudentLocation: boolean;
    studentCoords?: { latitude: number; longitude: number } | null;
    teacherCoords?: { latitude: number; longitude: number } | null;
  };
  activeSession: DailySessionItem | null;
  todaySession: DailySessionItem | null;
  sessions: DailySessionItem[];
  timetable: TimetableDayItem[];
  syllabus: {
    summary: { total: number; completed: number; inProgress: number; notStarted: number; completionPercent: number };
    items: SyllabusItem[];
  };
  tests: TestItem[];
  weakTopics: WeakTopicItem[];
  feeLedger: {
    monthKey: string;
    confirmedClasses: number;
    expectedClasses: number;
    attendancePercent: number;
    agreedMonthlyFee: number;
    perClassValue: number;
    proRataAmount: number;
    totalPaid: number;
    balanceDue: number;
    paymentStatus: 'paid' | 'partial' | 'pending';
    payments: FeePaymentItem[];
  };
  payments: FeePaymentItem[];
  scheduleRequests: ScheduleRequestItem[];
};

export async function fetchSmartTrackingOverview(demoRequestId: number, month?: string) {
  const { data } = await client.get<SmartTrackingOverview>(
    `/api/smart-tracking/${demoRequestId}/overview`,
    month ? { params: { month } } : undefined,
  );
  return data;
}

export async function checkInSession(
  demoRequestId: number,
  payload?: {
    latitude?: number;
    longitude?: number;
    sessionMode?: 'offline' | 'online';
    meetingLink?: string;
  },
) {
  const { data } = await client.post<{ message: string; session: DailySessionItem }>(
    `/api/smart-tracking/${demoRequestId}/sessions/check-in`,
    payload ?? {},
  );
  return data;
}

export async function updateMeetingLink(
  demoRequestId: number,
  payload: {
    meetingLink: string;
    scope: 'default' | 'today';
    classMode?: 'offline' | 'online' | 'both';
  },
) {
  const { data } = await client.patch<{
    message: string;
    scope: 'default' | 'today';
    classMode: 'offline' | 'online' | 'both';
    defaultMeetingLink: string | null;
    meetingLink?: string | null;
    provider: 'google_meet' | 'zoom' | 'teams' | 'other';
    todaySession?: DailySessionItem | null;
  }>(
    `/api/smart-tracking/${demoRequestId}/meeting-link`,
    payload,
  );
  return data;
}

export async function checkOutSession(
  demoRequestId: number,
  sessionId: number,
  payload: {
    topicCovered?: string;
    homeworkAssigned?: string;
    focusLevel?: 'high' | 'medium' | 'needs_attention';
    teacherRemarks?: string;
    voiceSummaryUrl?: string;
    attachments?: SmartAttachment[];
  },
) {
  const { data } = await client.post<{ message: string; session: DailySessionItem }>(
    `/api/smart-tracking/${demoRequestId}/sessions/${sessionId}/check-out`,
    payload,
  );
  return data;
}

export async function updateSessionHomework(
  demoRequestId: number,
  sessionId: number,
  payload: { homeworkDone?: boolean; addAttachment?: { title: string; url: string; kind: 'photo' | 'pdf' | 'note' } },
) {
  const { data } = await client.patch<{ message: string; session: DailySessionItem }>(
    `/api/smart-tracking/${demoRequestId}/sessions/${sessionId}`,
    payload,
  );
  return data;
}

export async function addSyllabusChapter(
  demoRequestId: number,
  payload: { subject: string; chapterTitle: string; board?: string; studentClass?: string },
) {
  const { data } = await client.post(`/api/smart-tracking/${demoRequestId}/syllabus`, payload);
  return data;
}

export async function importMasterSyllabus(
  demoRequestId: number,
  payload?: { board?: string; studentClass?: string; subject?: string },
) {
  const { data } = await client.post<{
    message: string;
    importedCount: number;
    skippedCount: number;
    totalChapters: number;
    board: string;
    studentClass: string;
  }>(`/api/smart-tracking/${demoRequestId}/syllabus/import-master`, payload ?? {});
  return data;
}

export type ChapterNoteItem = {
  id: number;
  title: string;
  intro: string;
  keyPoints: string[];
  body: string;
  videos: Array<{ title: string; videoId: string }>;
  access: 'public' | 'private';
};

export type ChapterContentResponse = {
  chapterTitle: string;
  subject: string;
  notes: ChapterNoteItem[];
};

export async function fetchChapterContent(
  demoRequestId: number,
  params: { subject: string; chapterTitle: string; board?: string; studentClass?: string },
) {
  const { data } = await client.get<ChapterContentResponse>(
    `/api/smart-tracking/${demoRequestId}/chapter-content`,
    { params },
  );
  return data;
}

export type QuizQuestionItem = {
  id: string;
  prompt: string;
  options: string[];
  marks: number;
};

export type QuizPaperSummary = {
  id: number;
  code: string;
  title: string;
  subject: string;
  chapterTitle: string;
  questionCount: number;
  totalMarks: number;
  durationMinutes: number;
  questions: QuizQuestionItem[];
};

export type QuizBreakdownItem = {
  questionId: string;
  prompt: string;
  selectedOption: string;
  correctAnswer: string;
  isCorrect: boolean;
  marks: number;
  awardedMarks: number;
};

export type QuizSubmitResult = {
  message: string;
  result: {
    score: number;
    totalMarks: number;
    percentage: number;
    grade: string;
    isWeakTopic: boolean;
    correctCount: number;
    wrongCount: number;
    breakdown: QuizBreakdownItem[];
  };
  test: TestItem;
};

export async function fetchAvailableQuizzes(
  demoRequestId: number,
  params?: { subject?: string; chapterTitle?: string; chapterId?: number },
) {
  const { data } = await client.get<{ quizzes: QuizPaperSummary[] }>(
    `/api/smart-tracking/${demoRequestId}/quizzes`,
    params ? { params } : undefined,
  );
  return data.quizzes ?? [];
}

export async function submitChapterQuiz(
  demoRequestId: number,
  payload: { paperId: number; answers: Array<{ questionId: string; selectedOption: string }> },
) {
  const { data } = await client.post<QuizSubmitResult>(
    `/api/smart-tracking/${demoRequestId}/tests/submit-quiz`,
    payload,
  );
  return data;
}

export async function updateSyllabusStatus(
  demoRequestId: number,
  itemId: number,
  status: 'not_started' | 'in_progress' | 'completed',
) {
  const { data } = await client.patch(`/api/smart-tracking/${demoRequestId}/syllabus`, { itemId, status });
  return data;
}

export async function toggleMutualSyllabusCheck(
  demoRequestId: number,
  itemId: number,
  patch: { teacherChecked?: boolean; studentChecked?: boolean },
) {
  const { data } = await client.patch<{ message: string; item: SyllabusItem }>(
    `/api/smart-tracking/${demoRequestId}/syllabus`,
    { itemId, ...patch },
  );
  return data;
}

export async function sendDelayAlert(demoRequestId: number, delayMinutes: 10 | 15 | 20) {
  const { data } = await client.post<{ message: string; delayMinutes: number; sentAt: string }>(
    `/api/smart-tracking/${demoRequestId}/sessions/delay-alert`,
    { delayMinutes },
  );
  return data;
}

export async function uploadVoiceSummaryAudio(formData: FormData) {
  const { data } = await client.post<{ url: string }>('/api/uploads', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function deleteSyllabusChapter(demoRequestId: number, itemId: number) {
  const { data } = await client.delete(`/api/smart-tracking/${demoRequestId}/syllabus`, { params: { itemId } });
  return data;
}

export async function deleteSyllabusSubject(demoRequestId: number, subject: string) {
  const { data } = await client.delete(`/api/smart-tracking/${demoRequestId}/syllabus`, { params: { subject } });
  return data;
}

export async function createTuitionTest(
  demoRequestId: number,
  payload: {
    title: string;
    subject: string;
    chapterTitle?: string;
    testType?: 'weekly' | 'monthly' | 'chapter' | 'mock';
    marksObtained: number;
    maxMarks: number;
    teacherRemarks?: string;
  },
) {
  const { data } = await client.post(`/api/smart-tracking/${demoRequestId}/tests`, payload);
  return data;
}

export async function recordFeePayment(
  demoRequestId: number,
  payload: { monthKey: string; amountPaid: number; paymentMethod: 'cash' | 'upi' | 'bank' | 'online'; referenceNote?: string },
) {
  const { data } = await client.post(`/api/smart-tracking/${demoRequestId}/fees`, payload);
  return data;
}

export async function confirmFeeReceipt(demoRequestId: number, paymentId: number) {
  const { data } = await client.patch(`/api/smart-tracking/${demoRequestId}/fees`, { paymentId });
  return data;
}

export async function createScheduleRequest(
  demoRequestId: number,
  payload: {
    requestType: 'leave' | 'reschedule' | 'extra_class';
    originalDate?: string;
    requestedDate: string;
    requestedSlot?: string;
    reason: string;
    autoApprove?: boolean;
  },
) {
  const { data } = await client.post(`/api/smart-tracking/${demoRequestId}/schedule-requests`, payload);
  return data;
}

export async function respondScheduleRequest(
  demoRequestId: number,
  requestId: number,
  action: 'approved' | 'rejected',
) {
  const { data } = await client.patch(`/api/smart-tracking/${demoRequestId}/schedule-requests`, { requestId, action });
  return data;
}

export async function fetchMonthlyReport(demoRequestId: number, month?: string) {
  const { data } = await client.get<{ report: { shareText: string; monthKey: string } }>(
    `/api/smart-tracking/${demoRequestId}/report`,
    month ? { params: { month } } : undefined,
  );
  return data.report;
}

export function getMonthlyReportPdfUrl(demoRequestId: number, month: string): string {
  const base = String(client.defaults.baseURL || '').replace(/\/$/, '');
  const token = getToken()?.access;
  const authPart = token ? `&token=${encodeURIComponent(token)}` : '';
  return `${base}/api/smart-tracking/${demoRequestId}/report/pdf?month=${encodeURIComponent(month)}${authPart}`;
}

export async function updateSmartTrackingEntitlement(
  demoRequestId: number,
  action:
    | 'request_upgrade'
    | 'accept_upgrade'
    | 'activate'
    | 'pay_advance_online'
    | 'pause'
    | 'decline_upgrade'
    | 'set_demo_days'
    | 'add_demo_date'
    | 'remove_demo_date'
    | 'set_demo_dates'
    | 'set_study_start_date'
    | 'set_class_timing'
    | 'switch_mode'
    | 'set_teacher_offer',
  extra?: {
    demoDays?: number;
    demoDate?: string;
    demoDates?: string[];
    classStartedAt?: string;
    preferredSlot?: string;
    targetMode?: 'basic' | 'smart';
    teacherOffersSmartTracking?: boolean;
    payProratedOnly?: boolean;
  },
) {
  const { data } = await client.post<{ message: string; entitlement: SmartTrackingEntitlement }>(
    `/api/smart-tracking/${demoRequestId}/entitlement`,
    { action, ...extra },
  );
  return data;
}

export type LeaderboardEntry = {
  rank: number;
  initials: string;
  value: number;
  isCurrentStudent: boolean;
};

export type LeaderboardResponse = {
  metric: 'score' | 'streak';
  optedIn: boolean;
  canToggle: boolean;
  peerGroupLabel: string;
  totalParticipants: number;
  entries: LeaderboardEntry[];
  myEntry: {
    rank: number | null;
    initials: string;
    value: number;
    isCurrentStudent: true;
  };
};

export async function fetchAreaLeaderboard(
  demoRequestId: number,
  metric: 'score' | 'streak' = 'score',
) {
  const { data } = await client.get<LeaderboardResponse>(
    `/api/smart-tracking/${demoRequestId}/leaderboard`,
    { params: { metric } },
  );
  return data;
}

export async function toggleAreaLeaderboard(demoRequestId: number, optIn: boolean) {
  const { data } = await client.patch<{ message: string; optedIn: boolean }>(
    `/api/smart-tracking/${demoRequestId}/leaderboard`,
    { optIn },
  );
  return data;
}
