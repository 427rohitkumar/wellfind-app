import type { MyApplication } from '../teaching-api';
import { useRouter } from 'expo-router';
import * as React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge, Card, COLORS, formatDate, QueryState, Screen, SectionTitle, StatCard, StatusBadge } from '@/components/wf';
import { BarChart } from '@/components/wf/charts';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { getErrorMessage } from '@/lib/api/client';
import { AllocationCard } from '../allocation-card';
import { useMyAllocations } from '../api';
import { useMyApplication, useTeacherMe } from '../teaching-api';

function getNextAction(app?: MyApplication) {
  if (!app)
    return { title: 'Application Status', text: 'Check your application progress, documents, and registration fee.', cta: 'Open Application Status' };
  const docsDone = [app.documents?.aadhaar?.uploaded, app.documents?.qualification?.uploaded].filter(Boolean).length;
  const fee = app.registrationFee?.status;
  if (app.rejected)
    return { title: 'Application closed', text: 'Please contact the Wellfind team if you have any questions.', cta: 'View Application' };
  if (['shortlisted', 'evaluation_completed'].includes(app.status) && fee === 'pending') {
    return {
      title: 'Pay the registration fee',
      text: `You are shortlisted. Pay ₹${Number(app.registrationFee?.amount || 1000).toLocaleString('en-IN')} to move to approval.`,
      cta: 'Go to Payment',
    };
  }
  if (fee === 'submitted')
    return { title: 'Payment is being verified', text: 'We received your payment details and will confirm shortly.', cta: 'View Status' };
  if (docsDone < 2)
    return { title: 'Upload your documents', text: `${docsDone} of 2 documents uploaded. Add your Aadhaar and qualification proof.`, cta: 'Upload Documents' };
  return { title: 'Your application is under review', text: 'Our team is reviewing your profile. Once approved, all teaching features will unlock automatically.', cta: 'View Status' };
}

const PALETTE = ['#0D9488', '#0284C7', '#D97706', '#16A34A', '#94A3B8', '#7C3AED'];
function count(items: string[]) {
  const out: Record<string, number> = {};
  items.forEach((k) => {
    if (k)
      out[k] = (out[k] ?? 0) + 1;
  });
  return Object.entries(out).map(([label, value], i) => ({ label, value, color: PALETTE[i % PALETTE.length] }));
}

function PendingApprovalCard({ app, onOpen }: { app?: MyApplication; onOpen: () => void }) {
  const next = getNextAction(app);
  return (
    <Card>
      <Badge label={app?.rejected ? 'Closed' : 'Awaiting approval'} tone={app?.rejected ? 'danger' : 'warn'} />
      <Text style={{ fontSize: 17, fontWeight: '800', color: COLORS.text, marginTop: 10, fontFamily: 'Inter' }}>{next.title}</Text>
      <Text style={{ fontSize: 13, color: COLORS.muted, marginTop: 6, lineHeight: 19, fontFamily: 'Inter' }}>{next.text}</Text>
      <Pressable
        onPress={onOpen}
        style={{
          marginTop: 14,
          backgroundColor: COLORS.teal,
          borderRadius: 12,
          paddingVertical: 11,
          paddingHorizontal: 16,
          alignItems: 'center',
        }}
      >
        <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 14, fontFamily: 'Inter' }}>{next.cta}</Text>
      </Pressable>
    </Card>
  );
}

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const user = useAuthStore.use.user();
  const q = useMyAllocations();
  const me = useTeacherMe();
  const app = useMyApplication();
  const isApproved
    = me.data?.approvalStatus === 'approved'
      || me.data?.status === 'approved'
      || app.data?.approved === true
      || app.data?.status === 'approved';
  const all = q.data?.docs ?? [];
  const pending = all.filter(a => a.status === 'assigned');
  const live = all.filter(a => ['assigned', 'accepted', 'active'].includes(a.status));
  const fee = me.data?.registrationFee;
  const name = me.data?.name || app.data?.fullName || user?.name || user?.email?.split('@')[0] || 'Teacher';

  return (
    <Screen
      title={`Hello, ${name}`}
      subtitle="Teacher portal"
      titleStyle={styles.headerTitle}
      subtitleStyle={styles.headerSubtitle}
      refreshing={q.isRefetching || app.isRefetching}
      onRefresh={() => {
        void q.refetch();
        void me.refetch();
        void app.refetch();
      }}
      bottomInset={insets.bottom + 70}
    >
      {!isApproved
        ? <PendingApprovalCard app={app.data} onOpen={() => router.push('/application' as any)} />
        : (
            <>
              {me.data
                ? (
                    <View style={{ marginBottom: 10, alignSelf: 'flex-start' }}>
                      <Badge label={me.data.availabilityStatus === 'free' ? 'Available for students' : 'Currently busy'} tone={me.data.availabilityStatus === 'free' ? 'ok' : 'warn'} />
                    </View>
                  )
                : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 6 }}>
                <StatCard label="Allocated students" value={all.length} tone="info" helper="All time" />
                <StatCard label="Current students" value={live.length} tone="ok" helper="Assigned, accepted or active" />
                <StatCard label="Awaiting your response" value={pending.length} tone="warn" helper="Accept or reject" />
                <StatCard label="Registration fee" value={fee?.status ? fee.status.charAt(0).toUpperCase() + fee.status.slice(1) : '—'} tone={fee?.status === 'paid' || fee?.status === 'waived' ? 'ok' : 'warn'} helper={fee?.year ? `Academic year ${fee.year}` : undefined} />
              </View>

              <SectionTitle
                action={(
                  <Pressable onPress={() => router.push('/requirements' as any)}>
                    <Text style={{ color: COLORS.teal, fontWeight: '700', fontSize: 13 }}>View all</Text>
                  </Pressable>
                )}
              >
                Waiting for you
              </SectionTitle>
              <QueryState
                isLoading={q.isLoading}
                error={q.isError ? getErrorMessage(q.error) : null}
                onRetry={() => q.refetch()}
                isEmpty={pending.length === 0}
                emptyTitle="No pending requests"
                emptyMessage="You are all caught up."
              >
                {pending.slice(0, 3).map(a => <AllocationCard key={a.id} item={a} onPress={() => router.push(`/teacher-student/${a.id}` as any)} />)}
              </QueryState>

              {all.length > 0
                ? (
                    <>
                      <SectionTitle>Allocations by status</SectionTitle>
                      <Card><BarChart items={count(all.map(a => a.status))} maxBars={6} /></Card>
                      <SectionTitle>Subjects taught</SectionTitle>
                      <Card><BarChart items={count(all.map(a => a.subject))} maxBars={6} /></Card>
                      <SectionTitle>Recent allocations</SectionTitle>
                      <Card>
                        {all.slice(0, 5).map(a => (
                          <Pressable key={a.id} onPress={() => router.push(`/teacher-student/${a.id}` as any)} style={{ paddingVertical: 7, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <View style={{ flex: 1 }}>
                              <Text style={{ fontWeight: '700', color: COLORS.text }}>{a.student?.name}</Text>
                              <Text style={{ color: COLORS.muted, fontSize: 12 }}>{[a.student?.studentClass, a.subject, formatDate(a.allocatedAt)].filter(Boolean).join(' • ')}</Text>
                            </View>
                            <StatusBadge status={a.status} />
                          </Pressable>
                        ))}
                      </Card>
                    </>
                  )
                : null}
            </>
          )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
    fontWeight: '500',
    fontFamily: 'Inter',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileBtn: {
    borderRadius: 22,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    padding: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#334155',
  },
  profileAvatarFallback: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
