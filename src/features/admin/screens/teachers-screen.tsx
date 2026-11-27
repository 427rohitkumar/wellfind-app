import { useRouter } from 'expo-router';
import * as React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Card,
  Chips,
  COLORS,
  QueryState,
  Screen,
  SearchBar,
  StatusBadge,
  useDebounced,
} from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { useTeachers } from '../api';

const AVAILABILITY_OPTIONS = [
  { label: 'All', value: 'all' },
  { label: 'Available', value: 'free' },
  { label: 'Allocated', value: 'allocated' },
];

export function TeachersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [status, setStatus] = React.useState('all');
  const [search, setSearch] = React.useState('');
  const debounced = useDebounced(search.trim());

  const q = useTeachers({ status, search: debounced });
  const docs = q.data?.docs ?? [];

  return (
    <Screen
      title="Teachers"
      subtitle={`${q.data?.totalDocs ?? 0} approved teachers`}
      refreshing={q.isRefetching}
      onRefresh={() => q.refetch()}
      bottomInset={insets.bottom + 70}
    >
      <SearchBar
        placeholder="Search by teacher name, subject or locality"
        value={search}
        onChangeText={setSearch}
      />

      <Chips options={AVAILABILITY_OPTIONS} value={status} onChange={setStatus} />

      <QueryState
        isLoading={q.isLoading}
        error={q.isError ? getErrorMessage(q.error) : null}
        onRetry={() => q.refetch()}
        isEmpty={docs.length === 0}
        emptyTitle="No approved teachers found"
        emptyMessage="Teachers approved from teacher enquiries will appear here."
      >
        {docs.map(t => (
          <Card key={t.id} onPress={() => router.push(`/admin/teacher/${t.id}` as any)}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{t.name}</Text>
              <StatusBadge status={t.availabilityStatus ?? 'free'} />
            </View>
            <Text style={styles.cardSub}>
              {[t.primarySubject, t.classLevels].filter(Boolean).join(' • ')}
            </Text>
            <Text style={styles.cardMeta}>
              {[
                t.mobile,
                t.locality,
                t.evaluationScore != null ? `Score ${t.evaluationScore}` : null,
              ]
                .filter(Boolean)
                .join(' • ')}
            </Text>
          </Card>
        ))}
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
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
