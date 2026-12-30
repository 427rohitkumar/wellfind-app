/* eslint-disable max-lines-per-function */
import * as React from 'react';
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { CheckCircle, ChevronRight } from '@/components/ui/icons';

export function SearchableDropdown({
  label,
  placeholder,
  options,
  value,
  multi = false,
  quickGroups,
  onChange,
}: {
  label: string;
  placeholder: string;
  options: readonly string[];
  value: string | string[];
  multi?: boolean;
  quickGroups?: Array<{ label: string; items: readonly string[] }>;
  onChange: (next: any) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [kbHeight, setKbHeight] = React.useState(0);

  React.useEffect(() => {
    const showEv = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEv = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const s1 = Keyboard.addListener(showEv, e => setKbHeight(e.endCoordinates?.height ?? 280));
    const s2 = Keyboard.addListener(hideEv, () => setKbHeight(0));
    return () => {
      s1.remove();
      s2.remove();
    };
  }, []);

  const selectedArr = React.useMemo(
    () => (Array.isArray(value) ? value : value ? [value] : []),
    [value],
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q)
      return options;
    return options.filter(opt => opt.toLowerCase().includes(q));
  }, [options, query]);

  const displayText = React.useMemo(() => {
    if (selectedArr.length === 0)
      return placeholder;
    if (!multi)
      return selectedArr[0];
    if (selectedArr.length <= 2)
      return selectedArr.join(', ');
    return `${selectedArr.slice(0, 2).join(', ')} +${selectedArr.length - 2} more`;
  }, [selectedArr, placeholder, multi]);

  const handleSelect = (opt: string) => {
    if (!multi) {
      onChange(opt);
      setOpen(false);
      setQuery('');
      return;
    }
    if (opt === 'All School Subjects') {
      onChange(selectedArr.includes(opt) ? [] : [opt]);
      return;
    }
    const withoutAll = selectedArr.filter(item => item !== 'All School Subjects');
    const exists = withoutAll.includes(opt);
    onChange(exists ? withoutAll.filter(i => i !== opt) : [...withoutAll, opt]);
  };

  const toggleGroup = (items: readonly string[]) => {
    const allIn = items.every(i => selectedArr.includes(i));
    if (allIn) {
      onChange(selectedArr.filter(i => !items.includes(i)));
    }
    else {
      const merged = new Set([...selectedArr, ...items]);
      onChange(Array.from(merged));
    }
  };

  const hasAsterisk = label.trim().endsWith('*');
  const cleanLabel = hasAsterisk ? label.trim().slice(0, -1).trim() : label;

  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>
        {cleanLabel}
        {hasAsterisk ? <Text style={styles.asterisk}> *</Text> : null}
      </Text>
      <Pressable style={styles.trigger} onPress={() => setOpen(true)}>
        <Text
          style={[styles.triggerText, selectedArr.length === 0 && styles.placeholderText]}
          numberOfLines={1}
        >
          {displayText}
        </Text>
        <View style={styles.chevronDown}>
          <ChevronRight size={17} color="#CBD5E1" />
        </View>
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={[styles.backdrop, kbHeight > 0 && { paddingBottom: kbHeight }]}>
          <View style={[styles.sheet, kbHeight > 0 && styles.sheetWithKb]}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{label}</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={8}>
                <Text style={styles.doneText}>{multi ? 'Done' : 'Close'}</Text>
              </Pressable>
            </View>

            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Search..."
              placeholderTextColor="#64748B"
              autoFocus={false}
            />

            {multi && quickGroups && quickGroups.length > 0 && (
              <View style={styles.groupRow}>
                {quickGroups.map((g) => {
                  const active = g.items.every(i => selectedArr.includes(i));
                  return (
                    <Pressable
                      key={g.label}
                      style={[styles.groupChip, active && styles.groupChipActive]}
                      onPress={() => toggleGroup(g.items)}
                    >
                      <Text style={[styles.groupChipText, active && styles.groupChipTextActive]}>
                        {g.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <ScrollView
              style={[styles.list, kbHeight > 0 && styles.listWithKb]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {filtered.map((opt) => {
                const active = selectedArr.includes(opt);
                return (
                  <Pressable
                    key={opt}
                    style={[styles.optionRow, active && styles.optionRowActive]}
                    onPress={() => handleSelect(opt)}
                  >
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>{opt}</Text>
                    {active
                      ? <CheckCircle size={18} color="#35D0BA" />
                      : <View style={styles.radioEmpty} />}
                  </Pressable>
                );
              })}
              {filtered.length === 0 && (
                <Text style={styles.emptyText}>No matching options</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fieldWrap: { gap: 8 },
  label: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  asterisk: { color: '#35D0BA', fontWeight: '800' },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
    borderBottomWidth: 1.5,
    borderBottomColor: '#2B416D',
    paddingHorizontal: 0,
    paddingVertical: 12,
    gap: 10,
  },
  triggerText: { flex: 1, color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  placeholderText: { color: '#94A3B8', fontWeight: '400' },
  chevronDown: { transform: [{ rotate: '90deg' }] },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#101D36',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    maxHeight: '78%',
    borderTopWidth: 1,
    borderColor: '#263B63',
    gap: 12,
  },
  sheetWithKb: {
    maxHeight: '92%',
  },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  doneText: { color: '#35D0BA', fontSize: 15, fontWeight: '700' },
  searchInput: {
    backgroundColor: '#172848',
    borderWidth: 1,
    borderColor: '#2B416D',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 14,
  },
  groupRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  groupChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2B416D',
    backgroundColor: '#172848',
  },
  groupChipActive: { borderColor: '#35D0BA', backgroundColor: '#0E4C53' },
  groupChipText: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  groupChipTextActive: { color: '#35D0BA' },
  list: { maxHeight: 340 },
  listWithKb: { maxHeight: 220 },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 4,
  },
  optionRowActive: { backgroundColor: 'rgba(53, 208, 186, 0.12)' },
  optionText: { flex: 1, color: '#E2E8F0', fontSize: 14, fontWeight: '500' },
  optionTextActive: { color: '#35D0BA', fontWeight: '700' },
  radioEmpty: { width: 18, height: 18, borderRadius: 999, borderWidth: 1.5, borderColor: '#475569' },
  emptyText: { color: '#64748B', textAlign: 'center', paddingVertical: 20, fontSize: 13 },
});
