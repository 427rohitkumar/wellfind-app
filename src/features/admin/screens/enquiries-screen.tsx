/* eslint-disable max-lines-per-function */
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, Chips, COLORS, formatDate, QueryState, Screen, SearchBar, StatusBadge, useDebounced } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { useStudentEnquiries, useTeacherEnquiries } from '../api';

const CATEGORY_TABS = [
  { label: 'Student Enquiries', value: 'student' },
  { label: 'Teacher Enquiries', value: 'teacher' },
] as const;

type EnquiryCategory = (typeof CATEGORY_TABS)[number]['value'];

const STUDENT_STATUS_OPTIONS = [
  { label: 'All', value: 'all' },
  { label: 'New', value: 'new' },
  { label: 'Contacted', value: 'contacted' },
  { label: 'In Progress', value: 'in_progress' },
  { label: 'Converted', value: 'converted' },
  { label: 'Closed', value: 'closed' },
];

const TEACHER_STATUS_OPTIONS = [
  { label: 'All', value: 'all' },
  { label: 'New', value: 'new' },
  { label: 'Under Review', value: 'under_review' },
  { label: 'Shortlisted', value: 'shortlisted' },
  { label: 'Evaluated', value: 'evaluation_completed' },
  { label: 'Approved', value: 'approved' },
  { label: 'Rejected', value: 'rejected' },
];

export function EnquiriesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: string }>();

  const [category, setCategory] = React.useState<EnquiryCategory>(
    params.type === 'teacher' ? 'teacher' : 'student',
  );
  const [status, setStatus] = React.useState('all');
  const [search, setSearch] = React.useState('');
  const debounced = useDebounced(search.trim());

  React.useEffect(() => {
    if (params.type === 'teacher' || params.type === 'student') {
      setCategory(params.type);
    }
  }, [params.type]);

  const studentQ = useStudentEnquiries(
    category === 'student' ? { status, search: debounced } : { limit: 1 },
  );
  const teacherQ = useTeacherEnquiries(
    category === 'teacher' ? { status, search: debounced } : { limit: 1 },
  );

  const isStudent = category === 'student';
  const activeQ = isStudent ? studentQ : teacherQ;
  const docs = activeQ.data?.docs ?? [];
  const statusOptions = isStudent ? STUDENT_STATUS_OPTIONS : TEACHER_STATUS_OPTIONS;

  const handleCategoryChange = (nextCategory: EnquiryCategory) => {
    if (nextCategory === category)
      return;
    setCategory(nextCategory);
    setStatus('all');
    setSearch('');
  };

  return (
    <Screen
      title={isStudent ? 'Student Enquiries' : 'Teacher Enquiries'}
      subtitle={`${activeQ.data?.totalDocs ?? 0} enquiries`}
      refreshing={activeQ.isRefetching}
      onRefresh={() => activeQ.refetch()}
      bottomInset={insets.bottom + 70}
    >
      {/* Category Tabs: Student (default) & Teacher */}
      <View style={styles.categoryWrap}>
        {CATEGORY_TABS.map((t) => {
          const active = category === t.value;
          return (
            <Pressable
              key={t.value}
              onPress={() => handleCategoryChange(t.value)}
              style={[styles.categoryTab, active && styles.categoryTabActive]}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.categoryText, active && styles.categoryTextActive]}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <SearchBar
        placeholder={isStudent ? 'Search by student name' : 'Search by teacher name or subject'}
        value={search}
        onChangeText={setSearch}
      />

      <Chips options={statusOptions} value={status} onChange={setStatus} />

      <QueryState
        isLoading={activeQ.isLoading}
        error={activeQ.isError ? getErrorMessage(activeQ.error) : null}
        onRetry={() => activeQ.refetch()}
        isEmpty={docs.length === 0}
        emptyTitle={isStudent ? 'No student enquiries found' : 'No teacher enquiries found'}
      >
        {isStudent
          ? (docs as Array<any>).map(e => (
              <Card key={e.id} onPress={() => router.push(`/admin/enquiry/${e.id}` as any)}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>{e.name}</Text>
                  <StatusBadge status={e.enquiryStatus} />
                </View>
                <Text style={styles.cardSub}>
                  {[e.studentClass, (e.subjects ?? []).join(', ')].filter(Boolean).join(' • ')}
                </Text>
                <Text style={styles.cardMeta}>
                  {`${e.phoneNumber} • ${formatDate(e.createdAt)}${
                    e.inquiryIntent === 'test_and_tutor'
                      ? ` • Test + Tutor${
                        e.preferredTestMode === 'digital'
                          ? ' (Online ₹49)'
                          : e.preferredTestMode === 'physical'
                            ? ' (Offline ₹99)'
                            : ''
                      }`
                      : ''
                  }`}
                </Text>
              </Card>
            ))
          : (docs as Array<any>).map(a => (
              <Card key={a.id} onPress={() => router.push(`/admin/application/${a.id}` as any)}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>{a.fullName}</Text>
                  <StatusBadge status={a.applicationStatus} />
                </View>
                <Text style={styles.cardSub}>
                  {[a.primarySubject, a.classLevel].filter(Boolean).join(' • ')}
                </Text>
                <Text style={styles.cardMeta}>
                  {`${a.phoneNumber} • ${formatDate(a.createdAt)}`}
                </Text>
              </Card>
            ))}
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  categoryWrap: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    padding: 3,
    marginBottom: 12,
  },
  categoryTab: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  categoryTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 2,
  },
  categoryText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.muted,
    fontFamily: 'Inter',
  },
  categoryTextActive: {
    color: COLORS.teal,
    fontWeight: '700',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    flex: 1,
    fontFamily: 'Inter',
  },
  cardSub: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 4,
    fontFamily: 'Inter',
  },
  cardMeta: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
    fontFamily: 'Inter',
  },
});
