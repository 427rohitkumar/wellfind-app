export type HistoryStatus = 'active' | 'completed' | 'declined';

export type AllocationHistoryItem = {
  id: string;
  studentName: string;
  gender: 'male' | 'female';
  requesterType: 'Parent' | 'Student';
  studentClass: string;
  board: string;
  subjects: string;
  locality: string;
  timing: string;
  status: HistoryStatus;
  startDate: string;
  endDate: string | null;
  sessionsTaught: number;
  note: string;
};

export const MOCK_ALLOCATION_HISTORY: AllocationHistoryItem[] = [
  {
    id: 'ah-1',
    studentName: 'Manav',
    gender: 'male',
    requesterType: 'Parent',
    studentClass: 'Class 4',
    board: 'CBSE',
    subjects: 'Science, Mathematics',
    locality: 'Digha Ghat, Patna',
    timing: 'Mon–Sat · 5:00 PM',
    status: 'active',
    startDate: '05 Oct 2026',
    endDate: null,
    sessionsTaught: 48,
    note: 'Focus on NCERT basics and weekly chapter quizzes.',
  },
  {
    id: 'ah-2',
    studentName: 'Shubham Raj',
    gender: 'male',
    requesterType: 'Student',
    studentClass: 'Class 7',
    board: 'CBSE',
    subjects: 'Maths, Science, English',
    locality: 'Balapur, Patna',
    timing: 'Mon–Fri · 6:00 PM',
    status: 'active',
    startDate: '02 Nov 2026',
    endDate: null,
    sessionsTaught: 31,
    note: 'Preparing for half-yearly exams with extra numerical practice.',
  },
  {
    id: 'ah-3',
    studentName: 'Ananya Kumari',
    gender: 'female',
    requesterType: 'Parent',
    studentClass: 'Class 9',
    board: 'ICSE',
    subjects: 'Physics, Chemistry, Maths',
    locality: 'Boring Road, Patna',
    timing: 'Mon–Sat · 4:00 PM',
    status: 'active',
    startDate: '12 Aug 2026',
    endDate: null,
    sessionsTaught: 74,
    note: 'Strong progress in trigonometry and laws of motion.',
  },
  {
    id: 'ah-4',
    studentName: 'Riya Sharma',
    gender: 'female',
    requesterType: 'Parent',
    studentClass: 'Class 10',
    board: 'CBSE',
    subjects: 'Mathematics, Science',
    locality: 'Patliputra Colony, Patna',
    timing: 'Mon–Sat · 6:30 PM',
    status: 'completed',
    startDate: '04 Jan 2026',
    endDate: '20 Mar 2026',
    sessionsTaught: 62,
    note: 'Board exam batch completed successfully.',
  },
  {
    id: 'ah-5',
    studentName: 'Kavya Singh',
    gender: 'female',
    requesterType: 'Parent',
    studentClass: 'Class 6',
    board: 'Bihar Board',
    subjects: 'All Subjects',
    locality: 'Rajendra Nagar, Patna',
    timing: 'Mon–Fri · 3:30 PM',
    status: 'completed',
    startDate: '10 Feb 2026',
    endDate: '25 Jun 2026',
    sessionsTaught: 88,
    note: 'Improved reading fluency and scored 86% in final term.',
  },
  {
    id: 'ah-6',
    studentName: 'Aarav Verma',
    gender: 'male',
    requesterType: 'Student',
    studentClass: 'Class 8',
    board: 'ICSE',
    subjects: 'Mathematics',
    locality: 'Kankarbagh, Patna',
    timing: 'Evening · 7:00 PM',
    status: 'declined',
    startDate: '15 Sep 2026',
    endDate: '15 Sep 2026',
    sessionsTaught: 0,
    note: 'Declined due to evening timing conflict.',
  },
];
