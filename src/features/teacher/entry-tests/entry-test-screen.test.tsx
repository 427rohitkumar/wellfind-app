import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as React from 'react';
import { Alert } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { client } from '@/lib/api/client';
import { WorkTab } from '../student-tabs';
import { EntryTestScreen } from './entry-test-screen';

jest.mock('expo-router', () => ({ useRouter: () => ({ replace: jest.fn(), back: jest.fn(), push: jest.fn() }), useLocalSearchParams: () => ({ id: '7' }) }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-flash-message', () => ({ __esModule: true, default: () => null, showMessage: jest.fn() }));
jest.mock('@/features/notifications/device', () => ({ unregisterDevice: jest.fn(), registerDevice: jest.fn() }));
jest.mock('@/lib/storage', () => ({ getItem: () => null, setItem: async () => undefined, removeItem: async () => undefined }));
jest.mock('@/lib/api/query-client', () => ({ clearAllCachedData: jest.fn(), queryClient: {} }));
jest.mock('@/lib/api/client', () => ({
  client: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
  unwrap: (body: any) => body.data,
  getErrorMessage: () => 'Boom',
}));

const api = client as unknown as { get: jest.Mock; post: jest.Mock; patch: jest.Mock };
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const TEST = {
  id: 7,
  status: 'scheduled',
  scheduledAt: '2026-11-29T10:00:00.000Z',
  venue: '12 Test Street',
  schedulingNote: null,
  canEnterResult: true,
  student: { name: 'Flow Student', studentClass: 'Class 7', subjects: ['Maths'], locality: 'Kankarbagh', preferredTiming: 'Evening', phoneNumber: '9876500000' },
  report: null,
};

function renderUi(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <QueryClientProvider client={qc}>{ui}</QueryClientProvider>
    </SafeAreaProvider>,
  );
}
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);

beforeEach(() => {
  jest.clearAllMocks();
  api.patch.mockResolvedValue({ data: { data: TEST } });
});

describe('entry test result', () => {
  beforeEach(() => api.get.mockResolvedValue({ data: { data: TEST } }));

  it('saves a draft with only the scores entered so far', async () => {
    renderUi(<EntryTestScreen />);
    await screen.findByText('Save draft');
    type('Mental ability (IQ)', '82');
    fireEvent.press(screen.getByText('+ Add a score'));
    type('Score 1 name', ' Memory ');
    type('Score 1 out of 100', '71');
    fireEvent.press(screen.getByText('Save draft'));

    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    const [url, body] = api.patch.mock.calls[0];
    expect(url).toBe('/api/teachers/me/tests/7');
    expect(body.submit).toBe(false);
    expect(body.report).toMatchObject({ iqScore: 82, extraScores: [{ label: 'Memory', score: 71 }], hoursPerWeek: null });
    expect(body.report).not.toHaveProperty('creativityScore');
  });

  it('submits only a complete result, after confirmation', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    renderUi(<EntryTestScreen />);
    await screen.findByText('Submit result');
    type('Mental ability (IQ)', '82');
    type('Creativity', '101');
    type('Academic level', '45');
    fireEvent.press(screen.getByText('Submit result'));
    expect(showMessage).toHaveBeenLastCalledWith(expect.objectContaining({ message: 'Creativity: enter a number from 0 to 100.' }));

    type('Creativity', '64');
    fireEvent.press(screen.getByText('Submit result'));
    expect(showMessage).toHaveBeenLastCalledWith(expect.objectContaining({ message: 'Add guidance for the teacher.' }));
    expect(alert).not.toHaveBeenCalled();

    type('Guidance for the teacher', 'Start with the basics.');
    fireEvent.press(screen.getByText('Submit result'));
    expect(api.patch).not.toHaveBeenCalled();
    alert.mock.calls[0]![2]![1]!.onPress!();

    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    expect(api.patch.mock.calls[0][1]).toMatchObject({ submit: true, report: { iqScore: 82, creativityScore: 64, academicScore: 45, recommendation: 'Start with the basics.' } });
  });
});

describe('academic test period', () => {
  const detail = { canRecord: true } as any;

  it('sends the chosen period for a test', async () => {
    api.get.mockResolvedValue({ data: { data: { docs: [] } } });
    api.post.mockResolvedValue({ data: { data: {} } });
    renderUi(<WorkTab id={3} detail={detail} />);
    fireEvent.press(await screen.findByText('+ Give work'));
    expect(screen.queryByText('Monthly')).toBeNull();
    fireEvent.press(screen.getByText('Class test'));
    fireEvent.press(screen.getByText('Monthly'));
    fireEvent.changeText(screen.getByPlaceholderText('e.g. Chapter 3 exercise'), 'November test');
    fireEvent.press(screen.getByText('Add'));

    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post.mock.calls[0][1]).toMatchObject({ kind: 'test', period: 'monthly', title: 'November test' });
  });
});
