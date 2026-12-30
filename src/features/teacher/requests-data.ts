export type TeacherDemoRequest = {
  id: number;
  initiatedBy?: 'parent' | 'teacher';
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  bookingStatus?: 'none' | 'parent_booked' | 'confirmed' | 'declined';
  parentBookedAt?: string | null;
  confirmedAt?: string | null;
  agreedMonthlyFee?: number | null;
  parentFeeConfirmed?: boolean;
  parentFeeConfirmedAt?: string | null;
  trackingMode?: 'basic' | 'smart';
  teacherOffersSmartTracking?: boolean;
  smartTrackingEnabled?: boolean;
  smartTrackingRequestedBy?: 'none' | 'teacher' | 'parent';
  baseMonthlyFee?: number | null;
  saasAddonFee?: number;
  suggestedMonthlyFee?: number | null;
  preferredSlot?: string;
  isPreview?: boolean;
  distanceKm?: number;
  teacherCoords?: { latitude: number; longitude: number } | null;
  requirementCoords?: { latitude: number; longitude: number } | null;
  requesterType?: 'Parent' | 'Student';
  accountCreatedAt?: string;
  subjects?: string;
  notes?: string;
  parentUser?: {
    phone?: string;
    phoneNumber?: string;
    createdAt?: string;
    avatarUrl?: string;
  } | null;
  requirement?: {
    name?: string;
    phoneNumber?: string;
    createdAt?: string;
    studentClass?: string;
    board?: string;
    locality?: string;
    budgetRange?: string;
  } | null;
};

const daysAgoIso = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

export const SAMPLE_PREVIEW_REQUESTS: TeacherDemoRequest[] = [
  {
    id: -1,
    status: 'pending',
    isPreview: true,
    requesterType: 'Parent',
    accountCreatedAt: daysAgoIso(10),
    distanceKm: 0.9,
    subjects: 'Mathematics, Science',
    preferredSlot: 'Mon – Sat · 5:00 PM',
    notes: 'Looking for an experienced tutor who can help with weekly tests and NCERT basics.',
    requirement: {
      name: 'Priya Sharma',
      phoneNumber: '+91 98765 43210',
      studentClass: 'Class 8',
      board: 'CBSE',
      locality: 'Patliputra Colony, Patna',
      budgetRange: '₹4,000 / mo',
    },
  },
  {
    id: -2,
    status: 'pending',
    isPreview: true,
    requesterType: 'Student',
    accountCreatedAt: daysAgoIso(95),
    distanceKm: 1.4,
    subjects: 'Physics, Chemistry, Mathematics',
    preferredSlot: 'Mon – Fri · 6:30 PM',
    notes: 'Preparing for Class 10 board exams, need concept clarity and numerical practice.',
    requirement: {
      name: 'Aarav Verma',
      phoneNumber: '+91 98765 43211',
      studentClass: 'Class 10',
      board: 'ICSE',
      locality: 'Boring Road, Patna',
      budgetRange: '₹5,000 / mo',
    },
  },
  {
    id: -3,
    status: 'accepted',
    isPreview: true,
    requesterType: 'Parent',
    accountCreatedAt: daysAgoIso(200),
    distanceKm: 1.8,
    subjects: 'All Subjects',
    preferredSlot: 'Mon – Sat · 4:00 PM',
    notes: 'Need daily homework help and reading practice.',
    requirement: {
      name: 'Sunita Devi',
      phoneNumber: '+91 98765 43212',
      studentClass: 'Class 5',
      board: 'Bihar Board',
      locality: 'Rajendra Nagar, Patna',
      budgetRange: '₹3,000 / mo',
    },
  },
];
