import * as React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export function toggleInList(list: string[], item: string): string[] {
  return list.includes(item) ? list.filter(x => x !== item) : [...list, item];
}

export function VerifiedAccountCard({
  name,
  phone,
  email,
}: {
  name?: string | null;
  phone?: string | null;
  email?: string | null;
}) {
  const meta = [phone, email && !email.includes('@phone.') ? email : null].filter(Boolean).join(' · ');
  return (
    <View style={styles.prefillCard}>
      <Text style={styles.prefillBadge}>Already Verified from Your Account</Text>
      <Text style={styles.prefillName}>{name || 'Wellfind User'}</Text>
      {meta ? <Text style={styles.prefillMeta}>{meta}</Text> : null}
    </View>
  );
}

export function SectionCard({
  step,
  title,
  sub,
  children,
}: {
  step: string;
  title: string;
  sub: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={styles.stepBadge}>
          <Text style={styles.stepBadgeText}>{step}</Text>
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={styles.cardTitle}>{title}</Text>
          <Text style={styles.cardSub}>{sub}</Text>
        </View>
      </View>
      {children}
    </View>
  );
}

export function ChipRow({
  options,
  selected,
  onSelect,
}: {
  options: readonly string[];
  selected: string | string[];
  onSelect: (val: string) => void;
}) {
  const isArr = Array.isArray(selected);
  return (
    <View style={styles.chipWrap}>
      {options.map((opt) => {
        const active = isArr ? selected.includes(opt) : selected === opt;
        return (
          <Pressable
            key={opt}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => onSelect(opt)}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  prefillCard: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 14,
    padding: 14,
    gap: 3,
  },
  prefillBadge: { fontSize: 10.5, fontWeight: '700', color: '#0F766E', textTransform: 'uppercase', letterSpacing: 0.4 },
  prefillName: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  prefillMeta: { fontSize: 12.5, color: '#475569' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 10,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 2 },
  stepBadge: {
    width: 26,
    height: 26,
    borderRadius: 99,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  cardSub: { fontSize: 11.5, color: '#64748B' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  chipActive: { borderColor: '#0F766E', backgroundColor: '#CCFBF1' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  chipTextActive: { color: '#0F766E', fontWeight: '700' },
});
