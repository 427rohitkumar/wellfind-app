import * as React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export function ChipGroup({
  options,
  selected,
  onSelect,
  multi = false,
}: {
  options: readonly string[];
  selected: string | string[];
  onSelect: (value: any) => void;
  multi?: boolean;
}) {
  const selectedArr = Array.isArray(selected) ? selected : [selected];

  const handlePress = (opt: string) => {
    if (!multi) {
      onSelect(opt);
      return;
    }
    const exists = selectedArr.includes(opt);
    const next = exists ? selectedArr.filter(item => item !== opt) : [...selectedArr, opt];
    onSelect(next);
  };

  return (
    <View style={styles.wrap}>
      {options.map((opt) => {
        const active = selectedArr.includes(opt);
        return (
          <Pressable
            key={opt}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => handlePress(opt)}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  chipActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  chipText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  chipTextActive: { color: '#FFFFFF' },
});
