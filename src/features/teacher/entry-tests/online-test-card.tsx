import * as React from 'react';
import { Linking, Text } from 'react-native';
import { showMessage } from 'react-native-flash-message';

import { Button, Card, COLORS, formatDateTime, InfoRow, SectionTitle } from '@/components/wf';
import { client, getErrorMessage, unwrap } from '@/lib/api/client';

export type OnlineTestInfo = {
  accessPin: string | null;
  submissionStatus: 'not_started' | 'in_progress' | 'submitted';
  objectiveScore: number | null;
  totalScore: number | null;
  maxScore: number | null;
  window: { state: 'not_started' | 'open' | 'expired'; startsAt: string; endsAt: string; durationMinutes: number } | null;
};

const STATUS = { not_started: 'Waiting for student', in_progress: 'Opened by student', submitted: 'Submitted' } as const;

type Props = {
  info: OnlineTestInfo | undefined;
  paper: { code: string; title: string } | null | undefined;
  /** Staff and the allocated teacher use different endpoints. */
  linkPath: string;
  canSend: boolean;
  onSent: () => void;
};

/** Time window, PIN and WhatsApp sharing of an online test. */
export function OnlineTestCard({ info, paper, linkPath, canSend, onSent }: Props) {
  const [busy, setBusy] = React.useState(false);
  const window = info?.window;
  const submitted = info?.submissionStatus === 'submitted';

  const send = async () => {
    setBusy(true);
    try {
      const res = unwrap<{ whatsappUrl: string }>((await client.post(linkPath)).data);
      await Linking.openURL(res.whatsappUrl);
      onSent();
    }
    catch (e) {
      showMessage({ message: getErrorMessage(e), type: 'danger' });
    }
    finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SectionTitle>Online test</SectionTitle>
      <Card>
        <InfoRow label="Question paper" value={paper ? `${paper.code} · ${paper.title}` : 'Not assigned'} />
        <InfoRow label="Opens" value={window ? formatDateTime(window.startsAt) : null} />
        <InfoRow label="Closes" value={window ? `${formatDateTime(window.endsAt)} (${window.durationMinutes} min)` : null} />
        <InfoRow label="Student" value={STATUS[info?.submissionStatus ?? 'not_started']} />
        <InfoRow label="PIN" value={info?.accessPin} />
        {submitted && <InfoRow label="Objective score" value={`${info?.objectiveScore ?? 0} of ${info?.maxScore ?? '-'}`} />}
        {submitted && info?.totalScore == null && <Text style={{ fontSize: 11, color: COLORS.muted }}>Written answers are marked in the web CRM.</Text>}
        {!submitted && window?.state === 'expired' && <Text style={{ fontSize: 12, color: COLORS.muted }}>The test time is over. A new time is needed to reopen it.</Text>}
        {canSend && !submitted && window && <Button label="Send link & PIN on WhatsApp" loading={busy} onPress={() => void send()} style={{ marginTop: 8 }} />}
        {!window && <Text style={{ fontSize: 12, color: COLORS.muted }}>A question paper and a test time are needed before the link can be sent.</Text>}
      </Card>
    </>
  );
}
