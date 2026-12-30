import type { ParentPopulationPin, TeacherAreaOverview } from '../onboarding/api';
import * as React from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ChevronRight } from '@/components/ui/icons';
import { formatDistance } from '@/lib/format-distance';

const PARENT_ICON = require('../../../../assets/parents-with-child.png');
const STUDENT_ICON = require('../../../../assets/student-with-book.png');

function dotColorHex(dotColor: ParentPopulationPin['dotColor']) {
  if (dotColor === 'red')
    return '#DC2626';
  if (dotColor === 'orange')
    return '#F97316';
  return '#16A34A';
}

export function NearbyStudentsSheet({
  visible,
  pins,
  onSelectPin,
  onClose,
}: {
  visible: boolean;
  pins: ParentPopulationPin[];
  onSelectPin: (pin: ParentPopulationPin) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={e => e.stopPropagation()}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>
              {`Nearby Students (${pins.length})`}
            </Text>
            <Text style={styles.sub}>Tap any student to view full academic requirement</Text>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
            {pins.length === 0
              ? <Text style={styles.empty}>No active students in this radius yet.</Text>
              : pins.map((pin) => {
                  const icon = pin.requesterType === 'Student' ? STUDENT_ICON : PARENT_ICON;
                  return (
                    <Pressable
                      key={pin.id}
                      style={styles.row}
                      onPress={() => {
                        onClose();
                        onSelectPin(pin);
                      }}
                    >
                      <Image source={icon} style={styles.avatar} />
                      <View style={styles.infoCol}>
                        <View style={styles.topLine}>
                          <Text style={styles.rowTitle} numberOfLines={1}>
                            {`${pin.requesterType} • ${pin.studentClass || 'Class'}`}
                          </Text>
                          {pin.existingRequest?.status === 'pending'
                            ? (
                                <Text style={{ fontSize: 10, fontWeight: '800', color: '#B45309', backgroundColor: '#FEF3C7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999 }}>
                                  {pin.existingRequest.initiatedBy === 'teacher' ? 'Sent' : 'Requested'}
                                </Text>
                              )
                            : pin.existingRequest?.status === 'accepted'
                              ? (
                                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#0F766E', backgroundColor: '#CCFBF1', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999 }}>
                                    Accepted
                                  </Text>
                                )
                              : null}
                          <View style={[styles.dot, { backgroundColor: dotColorHex(pin.dotColor) }]} />
                        </View>
                        <Text style={styles.rowSub} numberOfLines={1}>
                          {`${pin.board ? `${pin.board} • ` : ''}${pin.locality || 'Nearby'} • ${formatDistance(pin.distanceKm)}`}
                        </Text>
                      </View>
                      <ChevronRight size={17} color="#94A3B8" />
                    </Pressable>
                  );
                })}
          </ScrollView>

          <Pressable style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeText}>Close</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function NearbyTeachersSheet({
  visible,
  teachers,
  onClose,
}: {
  visible: boolean;
  teachers: TeacherAreaOverview['topNearbyTeachers'];
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={e => e.stopPropagation()}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>{`Nearby Teachers (${teachers.length})`}</Text>
            <Text style={styles.sub}>Active teachers in your area radius</Text>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
            {teachers.length === 0
              ? <Text style={styles.empty}>No other live teachers in this radius yet.</Text>
              : teachers.map(t => (
                  <View key={t.id} style={styles.row}>
                    <View style={styles.tAvatar}>
                      <Text style={styles.tAvatarText}>{t.name.charAt(0).toUpperCase()}</Text>
                    </View>
                    <View style={styles.infoCol}>
                      <Text style={styles.rowTitle} numberOfLines={1}>{t.name}</Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {`${t.primarySubject || 'All Subjects'}${t.experienceYears ? ` • ${t.experienceYears} yrs exp` : ''}`}
                      </Text>
                    </View>
                    <View style={styles.distBadge}>
                      <Text style={styles.distBadgeText}>{formatDistance(t.distanceKm)}</Text>
                    </View>
                  </View>
                ))}
          </ScrollView>

          <Pressable style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeText}>Close</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 22,
    maxHeight: '68%',
    gap: 10,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#CBD5E1',
    marginBottom: 4,
  },
  header: { gap: 2 },
  title: { fontSize: 16.5, fontWeight: '800', color: '#0F172A' },
  sub: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  scroll: { maxHeight: 340 },
  list: { gap: 8, paddingVertical: 4 },
  empty: { textAlign: 'center', color: '#64748B', fontSize: 13, paddingVertical: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 11,
  },
  avatar: { width: 42, height: 42, borderRadius: 999, backgroundColor: '#E2E8F0' },
  infoCol: { flex: 1, minWidth: 0, gap: 3 },
  topLine: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  rowTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A', flexShrink: 1 },
  dot: { width: 9, height: 9, borderRadius: 999 },
  rowSub: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  closeBtn: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  closeText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  tAvatar: {
    width: 42,
    height: 42,
    borderRadius: 999,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tAvatarText: { color: '#1D4ED8', fontSize: 16, fontWeight: '800' },
  distBadge: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  distBadgeText: { color: '#0F766E', fontSize: 11, fontWeight: '800' },
});
