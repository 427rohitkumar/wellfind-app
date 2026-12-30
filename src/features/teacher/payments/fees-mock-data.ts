export type AcademicFeeRow = {
  id: string;
  studentName: string;
  studentClass: string;
  monthKey: '2026-12' | '2026-11' | '2026-10';
  monthLabel: string;
  amount: number;
  status: 'paid' | 'pending';
  date: string;
  mode: string;
};

export type MonthlyReportBar = {
  label: string;
  amount: number;
  isProjected?: boolean;
};

export type RegistrationFeeRow = {
  id: string;
  planLabel: string;
  duration: string;
  amount: number;
  validFrom: string;
  validUntil: string;
  paidOn: string;
  status: 'active' | 'expired';
  reference: string;
};

export const MOCK_MONTHLY_BARS: MonthlyReportBar[] = [
  { label: 'Oct', amount: 8500 },
  { label: 'Nov', amount: 12000 },
  { label: 'Dec', amount: 9500 },
  { label: 'Jan*', amount: 13000, isProjected: true },
];

export const MOCK_ACADEMIC_FEES: AcademicFeeRow[] = [
  {
    id: 'af-1',
    studentName: 'Manav',
    studentClass: 'Class 4 · CBSE',
    monthKey: '2026-12',
    monthLabel: 'Dec 2026',
    amount: 3500,
    status: 'paid',
    date: '05 Dec 2026',
    mode: 'UPI',
  },
  {
    id: 'af-2',
    studentName: 'Shubham Raj',
    studentClass: 'Class 7 · CBSE',
    monthKey: '2026-12',
    monthLabel: 'Dec 2026',
    amount: 3500,
    status: 'pending',
    date: 'Due 30 Dec',
    mode: '—',
  },
  {
    id: 'af-3',
    studentName: 'Aarav Verma',
    studentClass: 'Class 10 · ICSE',
    monthKey: '2026-12',
    monthLabel: 'Dec 2026',
    amount: 6000,
    status: 'paid',
    date: '03 Dec 2026',
    mode: 'Cash',
  },
  {
    id: 'af-4',
    studentName: 'Manav',
    studentClass: 'Class 4 · CBSE',
    monthKey: '2026-11',
    monthLabel: 'Nov 2026',
    amount: 3500,
    status: 'paid',
    date: '04 Nov 2026',
    mode: 'UPI',
  },
  {
    id: 'af-5',
    studentName: 'Shubham Raj',
    studentClass: 'Class 7 · CBSE',
    monthKey: '2026-11',
    monthLabel: 'Nov 2026',
    amount: 3500,
    status: 'paid',
    date: '06 Nov 2026',
    mode: 'UPI',
  },
  {
    id: 'af-6',
    studentName: 'Aarav Verma',
    studentClass: 'Class 10 · ICSE',
    monthKey: '2026-11',
    monthLabel: 'Nov 2026',
    amount: 5000,
    status: 'paid',
    date: '02 Nov 2026',
    mode: 'Cash',
  },
  {
    id: 'af-7',
    studentName: 'Manav',
    studentClass: 'Class 4 · CBSE',
    monthKey: '2026-10',
    monthLabel: 'Oct 2026',
    amount: 3500,
    status: 'paid',
    date: '05 Oct 2026',
    mode: 'UPI',
  },
  {
    id: 'af-8',
    studentName: 'Aarav Verma',
    studentClass: 'Class 10 · ICSE',
    monthKey: '2026-10',
    monthLabel: 'Oct 2026',
    amount: 5000,
    status: 'paid',
    date: '03 Oct 2026',
    mode: 'Cash',
  },
];

export const MOCK_REGISTRATION_FEES: RegistrationFeeRow[] = [
  {
    id: 'rf-1',
    planLabel: '3 Months Plan',
    duration: 'Quarterly (90 days)',
    amount: 299,
    validFrom: '27 Dec 2026',
    validUntil: '27 Mar 2027',
    paidOn: '27 Dec 2026',
    status: 'active',
    reference: 'pay_UH9qM5jm7H3jbz',
  },
  {
    id: 'rf-2',
    planLabel: '6 Months Plan',
    duration: 'Half-Yearly (180 days)',
    amount: 499,
    validFrom: '27 Jun 2026',
    validUntil: '26 Dec 2026',
    paidOn: '27 Jun 2026',
    status: 'expired',
    reference: 'pay_RF4kP2mn8Q9xYz',
  },
];
