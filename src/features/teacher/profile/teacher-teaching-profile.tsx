import type { TeacherOnboardingProfile } from '../onboarding/api';
import * as React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge, Card } from '@/components/wf';
import { fetchTeacherOnboarding } from '../onboarding/api';

function formatSchedule(val?: string) {
  if (val === 'mon_fri')
    return 'Mon – Fri (5 days/wk)';
  if (val === 'mon_sat')
    return 'Mon – Sat (6 days/wk)';
  if (val === 'mon_sun')
    return 'Mon – Sun (7 days/wk)';
  if (val === 'alternate')
    return 'Alternate Days (3 days/wk)';
  return val || '—';
}

function splitCsv(val?: string | string[] | null): string[] {
  if (!val)
    return [];
  if (Array.isArray(val))
    return val.map(s => String(s).trim()).filter(Boolean);
  return String(val).split(',').map(s => s.trim()).filter(Boolean);
}

function ChipList({ items, tone = 'teal' }: { items: string[]; tone?: 'teal' | 'blue' | 'slate' }) {
  if (items.length === 0)
    return <Text style={styles.emptyVal}>—</Text>;
  return (
    <View style={styles.chipsWrap}>
      {items.map(item => (
        <View
          key={item}
          style={[
            styles.chip,
            tone === 'blue' && styles.chipBlue,
            tone === 'slate' && styles.chipSlate,
          ]}
        >
          <Text
            style={[
              styles.chipText,
              tone === 'blue' && styles.chipTextBlue,
              tone === 'slate' && styles.chipTextSlate,
            ]}
          >
            {item}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function TeachingOverviewCard({ profile }: { profile: TeacherOnboardingProfile }) {
  const subjects = splitCsv(profile.primarySubject);
  const classes = splitCsv(profile.classLevels);
  const boards = splitCsv(profile.boards);
  const fees = Array.isArray(profile.classFeeMatrix) ? profile.classFeeMatrix : [];

  return (
    <Card>
      <View style={styles.statusHeader}>
        <Text style={styles.cardSubTitle}>Teaching &amp; Academic Details</Text>
        <Badge
          label={profile.isLiveOnMap ? 'Verified & Live' : 'Not Verified'}
          tone={profile.isLiveOnMap ? 'ok' : 'warn'}
        />
      </View>

      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Qualification</Text>
        <Text style={styles.infoValue}>{profile.qualification || '—'}</Text>
      </View>
      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Experience</Text>
        <Text style={styles.infoValue}>{profile.experienceYears || '—'}</Text>
      </View>
      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Weekly Schedule</Text>
        <Text style={styles.infoValue}>{formatSchedule(profile.teachingSchedule)}</Text>
      </View>
      {profile.availability
        ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Preferred Timing</Text>
              <Text style={styles.infoValue}>{profile.availability}</Text>
            </View>
          )
        : null}

      <View style={styles.chipSection}>
        <Text style={styles.sectionLabel}>Subjects You Teach</Text>
        <ChipList items={subjects} tone="blue" />
      </View>

      <View style={styles.chipSection}>
        <Text style={styles.sectionLabel}>Classes You Teach</Text>
        <ChipList items={classes} tone="teal" />
      </View>

      <View style={styles.chipSection}>
        <Text style={styles.sectionLabel}>Boards</Text>
        <ChipList items={boards} tone="slate" />
      </View>

      {fees.length > 0
        ? (
            <View style={styles.feeSection}>
              <Text style={styles.sectionLabel}>Class &amp; Board Monthly Fees</Text>
              {fees.map(f => (
                <View key={`${f.studentClass}-${f.board}`} style={styles.feeRow}>
                  <Text style={styles.feeLeft}>
                    {f.studentClass}
                    {' · '}
                    {f.board}
                  </Text>
                  <Text style={styles.feeRight}>
                    ₹
                    {f.monthlyFee}
                    /mo
                  </Text>
                </View>
              ))}
            </View>
          )
        : null}
    </Card>
  );
}

export function LocationDetailsCard({ profile }: { profile: TeacherOnboardingProfile }) {
  const rawAddr = (profile.locationAddress || '').trim();
  const labelMatch = rawAddr.match(/^\[([^\]]+)\]\s*(.*)$/);
  const addrLabel = labelMatch?.[1] || 'Home';
  const cleanAddress = labelMatch ? labelMatch[2] : rawAddr;

  return (
    <Card>
      <View style={styles.statusHeader}>
        <Text style={styles.cardSubTitle}>Location &amp; Coverage</Text>
        <View style={styles.labelBadge}>
          <Text style={styles.labelBadgeText}>{addrLabel}</Text>
        </View>
      </View>

      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Area / Locality</Text>
        <Text style={styles.infoValue}>{profile.locality || '—'}</Text>
      </View>

      {cleanAddress
        ? (
            <View style={styles.addrBlock}>
              <Text style={styles.infoLabel}>Detailed Address</Text>
              <Text style={styles.addrText}>{cleanAddress}</Text>
            </View>
          )
        : null}

      <View style={[styles.infoRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
        <Text style={styles.infoLabel}>Traveling Radius</Text>
        <Text style={[styles.infoValue, { color: '#0D9488' }]}>
          {profile.serviceRadiusKm ? `${profile.serviceRadiusKm} km` : '—'}
        </Text>
      </View>
    </Card>
  );
}

export function TeacherTeachingProfileSection({
  onEmailResolved,
}: {
  onEmailResolved?: (email: string) => void;
}) {
  const [profile, setProfile] = React.useState<TeacherOnboardingProfile | null>(null);

  React.useEffect(() => {
    let active = true;
    fetchTeacherOnboarding()
      .then((p) => {
        if (!active || !p)
          return;
        setProfile(p);
        if (p.email && !p.email.includes('@phone.') && onEmailResolved) {
          onEmailResolved(p.email);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [onEmailResolved]);

  if (!profile)
    return null;

  return (
    <View style={styles.stack}>
      <TeachingOverviewCard profile={profile} />
      <LocationDetailsCard profile={profile} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  cardSubTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 10,
  },
  infoLabel: { fontSize: 13, color: '#64748B', fontWeight: '500' },
  infoValue: { fontSize: 13, color: '#0F172A', fontWeight: '700', textAlign: 'right', flexShrink: 1 },
  chipSection: { paddingTop: 10, gap: 6 },
  sectionLabel: { fontSize: 12, fontWeight: '700', color: '#475569' },
  emptyVal: { fontSize: 13, color: '#94A3B8' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  chipBlue: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  chipSlate: { backgroundColor: '#F8FAFC', borderColor: '#CBD5E1' },
  chipText: { fontSize: 11.5, fontWeight: '700', color: '#0F766E' },
  chipTextBlue: { color: '#1D4ED8' },
  chipTextSlate: { color: '#334155' },
  feeSection: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 6,
  },
  feeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  feeLeft: { fontSize: 12.5, fontWeight: '600', color: '#334155' },
  feeRight: { fontSize: 13, fontWeight: '800', color: '#0D9488' },
  labelBadge: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  labelBadgeText: { fontSize: 11, fontWeight: '700', color: '#0F766E' },
  addrBlock: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 3,
  },
  addrText: { fontSize: 12.5, fontWeight: '600', color: '#0F172A', lineHeight: 18 },
});
