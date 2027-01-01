import {
  formatStudySessionSummary,
  isValidFourDigitPin,
  saveStudyPin,
  verifyStudyPin,
} from './study-mode-store';

jest.mock('@/lib/storage', () => {
  const mem = new Map<string, string>();
  return {
    getItem: <T>(k: string): T | null => (mem.has(k) ? JSON.parse(mem.get(k)!) : null),
    setItem: async <T>(k: string, v: T) => {
      mem.set(k, JSON.stringify(v));
    },
    removeItem: async (k: string) => {
      mem.delete(k);
    },
  };
});

describe('study-mode-store', () => {
  it('validates 4-digit PINs strictly', () => {
    expect(isValidFourDigitPin('1234')).toBe(true);
    expect(isValidFourDigitPin('123')).toBe(false);
    expect(isValidFourDigitPin('12ab')).toBe(false);
    expect(isValidFourDigitPin('12345')).toBe(false);
  });

  it('saves salted PIN hash and verifies correctly', async () => {
    await saveStudyPin('4321');
    expect(verifyStudyPin('4321')).toBe(true);
    expect(verifyStudyPin('1234')).toBe(false);
  });

  it('formats last study session summaries cleanly', () => {
    expect(
      formatStudySessionSummary({
        durationMin: 28,
        targetMin: 30,
        completedAt: '2027-01-01T14:00:00Z',
        leftAppCount: 1,
        awaySeconds: 18,
      }),
    ).toBe('Focused 28/30 min · Left app 1 time');

    expect(
      formatStudySessionSummary({
        durationMin: 25,
        targetMin: null,
        completedAt: '2027-01-01T14:00:00Z',
        leftAppCount: 0,
        awaySeconds: 0,
      }),
    ).toBe('Focused 25 min · Zero distractions');
  });
});
