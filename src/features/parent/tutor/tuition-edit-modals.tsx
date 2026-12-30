import * as React from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

function toIsoDate(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T09:00:00.000Z`;
}

export function ClassStartDateModal({
  visible,
  currentIso,
  confirmedIso,
  busy,
  onSelectDate,
  onClose,
}: {
  visible: boolean;
  currentIso?: string | null;
  confirmedIso?: string | null;
  busy: boolean;
  onSelectDate: (iso: string) => void;
  onClose: () => void;
}) {
  const today = React.useMemo(() => new Date(), []);
  const yesterday = React.useMemo(() => new Date(today.getTime() - 86_400_000), [today]);
  const year = today.getFullYear();
  const month = today.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = today.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const selectedDay = currentIso ? new Date(currentIso).getDate() : null;
  const selectedMonth = currentIso ? new Date(currentIso).getMonth() : null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Select Class Start Date</Text>
          <Text style={styles.sub}>Days active will count from the actual first day of class.</Text>

          <View style={styles.quickRow}>
            <Pressable style={styles.quickBtn} disabled={busy} onPress={() => onSelectDate(toIsoDate(today))}>
              <Text style={styles.quickText}>Today</Text>
            </Pressable>
            <Pressable style={styles.quickBtn} disabled={busy} onPress={() => onSelectDate(toIsoDate(yesterday))}>
              <Text style={styles.quickText}>Yesterday</Text>
            </Pressable>
          </View>
          {confirmedIso
            ? (
                <Pressable style={styles.quickBtn} disabled={busy} onPress={() => onSelectDate(confirmedIso)}>
                  <Text style={styles.quickText}>Start from Confirmed Date</Text>
                </Pressable>
              )
            : null}

          <Text style={styles.monthHeading}>{monthLabel}</Text>
          <View style={styles.dayGrid}>
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
              const isSelected = selectedDay === day && selectedMonth === month;
              const isFuture = day > today.getDate();
              return (
                <Pressable
                  key={day}
                  disabled={busy || isFuture}
                  style={[styles.dayCell, isSelected && styles.dayCellActive, isFuture && styles.dayCellDisabled]}
                  onPress={() => onSelectDate(toIsoDate(new Date(year, month, day)))}
                >
                  <Text style={[styles.dayText, isSelected && styles.dayTextActive, isFuture && styles.dayTextDisabled]}>
                    {day}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelText}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

export function FinalFeeModal({
  visible,
  initialFee,
  busy,
  onSave,
  onClose,
}: {
  visible: boolean;
  initialFee?: number | null;
  busy: boolean;
  onSave: (fee: number) => void;
  onClose: () => void;
}) {
  const [val, setVal] = React.useState(initialFee ? String(initialFee) : '');

  React.useEffect(() => {
    if (visible)
      setVal(initialFee ? String(initialFee) : '');
  }, [visible, initialFee]);

  const numeric = Number(val.replace(/\D/g, ''));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Final Monthly Fee</Text>
          <Text style={styles.sub}>Set the agreed monthly fee finalized with your tutor (synced on both sides).</Text>

          <View style={styles.inputWrap}>
            <Text style={styles.rupee}>₹</Text>
            <TextInput
              style={styles.input}
              value={val}
              onChangeText={t => setVal(t.replace(/\D/g, ''))}
              placeholder="3500"
              placeholderTextColor="#94A3B8"
              keyboardType="number-pad"
            />
            <Text style={styles.perMo}>/ month</Text>
          </View>

          <View style={styles.btnRow}>
            <Pressable style={styles.cancelBtnFlex} onPress={onClose}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.saveBtn, (!numeric || busy) && styles.saveBtnDisabled]}
              disabled={!numeric || busy}
              onPress={() => onSave(numeric)}
            >
              <Text style={styles.saveText}>{busy ? 'Saving...' : 'Save Fee'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    gap: 10,
  },
  title: { fontSize: 16.5, fontWeight: '800', color: '#0F172A' },
  sub: { fontSize: 12, color: '#64748B', lineHeight: 17 },
  quickRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  quickBtn: {
    flex: 1,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  quickText: { color: '#0F766E', fontSize: 12.5, fontWeight: '800' },
  monthHeading: { fontSize: 12.5, fontWeight: '800', color: '#334155', marginTop: 4 },
  dayGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dayCell: {
    width: 38,
    height: 36,
    borderRadius: 9,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellActive: { backgroundColor: '#0D9488', borderColor: '#0D9488' },
  dayCellDisabled: { opacity: 0.35 },
  dayText: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  dayTextActive: { color: '#FFFFFF' },
  dayTextDisabled: { color: '#94A3B8' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#0D9488',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    gap: 6,
  },
  rupee: { fontSize: 16, fontWeight: '800', color: '#0F766E' },
  input: { flex: 1, fontSize: 16, fontWeight: '800', color: '#0F172A' },
  perMo: { fontSize: 12.5, fontWeight: '600', color: '#64748B' },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  cancelBtn: {
    marginTop: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  cancelBtnFlex: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  cancelText: { color: '#334155', fontSize: 13, fontWeight: '800' },
  saveBtn: {
    flex: 1,
    backgroundColor: '#0D9488',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  saveBtnDisabled: { opacity: 0.5 },
  saveText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
