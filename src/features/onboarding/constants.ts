export const CLASS_OPTIONS = [
  'Nursery',
  'LKG',
  'UKG',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
] as const;

export const BOARD_OPTIONS = [
  'CBSE',
  'Bihar Board',
  'ICSE',
  'Other',
] as const;

export const SUBJECT_OPTIONS = [
  'All School Subjects',
  'Mathematics',
  'Science',
  'English & Grammar',
  'Social Science',
  'Hindi',
  'Sanskrit',
  'Computer / Coding',
] as const;

export const BUDGET_OPTIONS = [
  '₹2,500 – ₹4,000 / month',
  '₹4,000 – ₹6,500 / month',
  '₹6,500 – ₹9,000 / month',
  '₹9,000+ / month (Senior/Specialist)',
] as const;

export function getBudgetOptionsForClassAndBoard(studentClass: string, board: string): readonly string[] {
  const isIcse = board.trim().toUpperCase() === 'ICSE';

  if (studentClass === 'Nursery' || studentClass === 'LKG' || studentClass === 'UKG') {
    return isIcse
      ? ['₹3,500 / month', '₹4,000 / month', '₹4,500 / month', '₹5,000 / month']
      : ['₹3,000 / month', '₹3,500 / month', '₹4,000 / month', '₹4,500 / month'];
  }

  if (
    studentClass === 'Class 1'
    || studentClass === 'Class 2'
    || studentClass === 'Class 3'
    || studentClass === 'Class 4'
    || studentClass === 'Class 5'
  ) {
    return isIcse
      ? [
          '₹4,000 – ₹5,000 / month',
          '₹5,000 – ₹6,000 / month',
          '₹6,000 – ₹7,000 / month',
          '₹7,000+ / month (Senior/Specialist)',
        ]
      : [
          '₹3,500 – ₹4,500 / month',
          '₹4,500 – ₹5,500 / month',
          '₹5,500 – ₹6,500 / month',
          '₹6,500+ / month (Senior/Specialist)',
        ];
  }

  if (studentClass === 'Class 6' || studentClass === 'Class 7' || studentClass === 'Class 8') {
    return isIcse
      ? [
          '₹5,000 – ₹6,500 / month',
          '₹6,500 – ₹8,000 / month',
          '₹8,000 – ₹9,500 / month',
          '₹9,500+ / month (Senior/Specialist)',
        ]
      : [
          '₹4,500 – ₹6,000 / month',
          '₹6,000 – ₹7,500 / month',
          '₹7,500 – ₹9,000 / month',
          '₹9,000+ / month (Senior/Specialist)',
        ];
  }

  if (studentClass === 'Class 9' || studentClass === 'Class 10') {
    return isIcse
      ? [
          '₹5,500 – ₹7,000 / month',
          '₹7,000 – ₹8,500 / month',
          '₹8,500 – ₹9,500 / month',
          '₹9,500+ / month (Senior/Specialist)',
        ]
      : [
          '₹5,000 – ₹6,500 / month',
          '₹6,500 – ₹8,000 / month',
          '₹8,000 – ₹9,000 / month',
          '₹9,000+ / month (Senior/Specialist)',
        ];
  }

  return BUDGET_OPTIONS;
}

export const TIMING_OPTIONS = [
  { label: 'Morning', detail: '6:30 AM – 8 AM' },
  { label: 'Afternoon', detail: '2 PM – 5 PM' },
  { label: 'Evening', detail: '5 PM – 6 PM' },
  { label: 'Late evening', detail: '6 PM – 8 PM' },
  { label: 'Flexible', detail: 'Mutually agreed' },
] as const;

export const QUALIFICATION_OPTIONS = [
  '12th Pass',
  'Diploma',
  'Graduate (B.A. / B.Sc. / B.Com)',
  'Graduate (BCA / B.Sc-IT / BBA)',
  'B.Tech / B.E.',
  'B.Ed',
  'Post Graduate (M.A. / M.Sc. / M.Com)',
  'MCA',
  'MBA',
  'M.Tech / M.E.',
  'M.Ed',
  'PhD',
  'Other',
] as const;

export const EXPERIENCE_OPTIONS = [
  '0 years (Fresher)',
  'Less than 1 year',
  '1–2 years',
  '2–3 years',
  '3–4 years',
  '4–5 years',
  '5–6 years',
  '6–10 years',
  '10+ years',
] as const;

export const AVAILABILITY_OPTIONS = [
  'Morning',
  'Afternoon',
  'Evening',
  'Morning & evening',
  'Flexible',
] as const;

export const TEACHING_SCHEDULE_OPTIONS = [
  { key: 'mon_fri', label: 'Mon – Fri', detail: '5 days / week' },
  { key: 'mon_sat', label: 'Mon – Sat', detail: '6 days / week' },
  { key: 'mon_sun', label: 'Mon – Sun', detail: '7 days / week' },
  { key: 'alternate', label: 'Alternate Days', detail: '3 days / week' },
] as const;

export const PATNA_LOCALITIES: Array<{ name: string; lat: number; lng: number }> = [
  { name: 'Boring Road', lat: 25.6127, lng: 85.1157 },
  { name: 'Kankarbagh', lat: 25.5993, lng: 85.1614 },
  { name: 'Bailey Road', lat: 25.6094, lng: 85.0875 },
  { name: 'Rajendra Nagar', lat: 25.6043, lng: 85.1652 },
  { name: 'Patliputra Colony', lat: 25.6263, lng: 85.1072 },
  { name: 'Ashiana Nagar', lat: 25.6184, lng: 85.0751 },
  { name: 'Danapur', lat: 25.6327, lng: 85.0468 },
  { name: 'Phulwari Sharif', lat: 25.5736, lng: 85.0789 },
  { name: 'Anisabad', lat: 25.5819, lng: 85.1011 },
  { name: 'Boring Canal Road', lat: 25.6145, lng: 85.1202 },
  { name: 'Exhibition Road', lat: 25.6111, lng: 85.1445 },
  { name: 'Gardanibagh', lat: 25.5955, lng: 85.1168 },
];
