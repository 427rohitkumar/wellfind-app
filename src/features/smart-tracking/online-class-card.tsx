import * as React from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import Svg, { Path, Rect } from 'react-native-svg';

import { getErrorMessage } from '@/lib/api/client';
import { updateMeetingLink } from './api';

export function isValidHttpsMeetingUrl(raw?: string | null): boolean {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed || trimmed.length > 600)
    return false;
  if (!/^https:\/\//i.test(trimmed))
    return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname) && parsed.hostname.includes('.');
  }
  catch {
    return false;
  }
}

export function getMeetingProviderLabel(raw?: string | null): string {
  const lower = String(raw ?? '').toLowerCase();
  if (lower.includes('meet.google.com'))
    return 'Google Meet';
  if (lower.includes('zoom.us') || lower.includes('zoom.com'))
    return 'Zoom';
  if (lower.includes('teams.microsoft.com') || lower.includes('teams.live.com'))
    return 'Microsoft Teams';
  return 'Online Link';
}

export function VideoIcon({ color = '#338A84', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
      <Rect x="2" y="6" width="14" height="12" rx="2" />
      <Path d="m16 10 6-3v10l-6-3v-4Z" />
    </Svg>
  );
}

export function OnlineClassLinkModal({
  visible,
  demoRequestId,
  initialLink,
  onSavedTodayLink,
  onSaved,
  onClose,
}: {
  visible: boolean;
  demoRequestId: number;
  initialLink?: string | null;
  onSavedTodayLink: (link: string | null) => void;
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const [linkInput, setLinkInput] = React.useState(initialLink || '');
  const [scope, setScope] = React.useState<'default' | 'today'>('default');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (visible) {
      setLinkInput(initialLink || '');
      setScope('default');
    }
  }, [visible, initialLink]);

  const handleSave = async (clear = false) => {
    const trimmed = clear ? '' : linkInput.trim();
    if (!clear && !isValidHttpsMeetingUrl(trimmed)) {
      showMessage({
        message: 'Paste a valid https:// Google Meet or Zoom link.',
        type: 'warning',
      });
      return;
    }

    setSaving(true);
    try {
      const res = await updateMeetingLink(demoRequestId, {
        meetingLink: trimmed,
        scope,
      });
      if (scope === 'today')
        onSavedTodayLink(clear ? null : trimmed);
      showMessage({ message: res.message, type: 'success' });
      onClose();
      await onSaved();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={() => {}}>
          <View style={styles.modalHeader}>
            <View style={styles.iconCircle}>
              <VideoIcon color="#338A84" size={18} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>Online Class Link</Text>
              <Text style={styles.modalSub}>Paste a Google Meet or Zoom HTTPS link.</Text>
            </View>
          </View>

          <TextInput
            style={styles.input}
            value={linkInput}
            onChangeText={setLinkInput}
            placeholder="https://meet.google.com/abc-defg-hij"
            placeholderTextColor="#94A3B8"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />

          <Text style={styles.scopeLabel}>Save For</Text>
          <View style={styles.scopeTrack}>
            <Pressable
              style={[styles.scopeBtn, scope === 'default' && styles.scopeBtnActive]}
              onPress={() => setScope('default')}
            >
              <Text style={[styles.scopeText, scope === 'default' && styles.scopeTextActive]}>
                Default for student
              </Text>
            </Pressable>
            <Pressable
              style={[styles.scopeBtn, scope === 'today' && styles.scopeBtnActive]}
              onPress={() => setScope('today')}
            >
              <Text style={[styles.scopeText, scope === 'today' && styles.scopeTextActive]}>
                Today only
              </Text>
            </Pressable>
          </View>

          <View style={styles.actionsRow}>
            {initialLink
              ? (
                  <Pressable
                    style={[styles.clearBtn, saving && { opacity: 0.6 }]}
                    disabled={saving}
                    onPress={() => void handleSave(true)}
                  >
                    <Text style={styles.clearBtnText}>Clear</Text>
                  </Pressable>
                )
              : null}
            <Pressable style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.saveBtn, saving && { opacity: 0.6 }]}
              disabled={saving}
              onPress={() => void handleSave(false)}
            >
              <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Link'}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function OnlineClassRow({
  isTeacher,
  activeLink,
  isDefaultLink,
  onEditPress,
}: {
  isTeacher: boolean;
  activeLink: string | null;
  isDefaultLink: boolean;
  onEditPress: () => void;
}) {
  const hasLink = Boolean(activeLink && isValidHttpsMeetingUrl(activeLink));
  const provider = hasLink ? getMeetingProviderLabel(activeLink) : null;

  const openMeeting = () => {
    if (!activeLink)
      return;
    void Linking.openURL(activeLink).catch(() => {
      showMessage({ message: 'Unable to open meeting link on this device.', type: 'danger' });
    });
  };

  if (!isTeacher) {
    if (!hasLink)
      return null;
    return (
      <View style={styles.parentJoinCard}>
        <View style={styles.rowLeft}>
          <View style={styles.iconCircleSm}>
            <VideoIcon color="#338A84" size={15} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{`${provider} Ready`}</Text>
            <Text style={styles.rowSub} numberOfLines={1}>
              {isDefaultLink ? 'Student class room link' : 'Updated for today\'s class'}
            </Text>
          </View>
        </View>
        <Pressable
          style={({ pressed }) => [styles.joinPillBtn, pressed && { opacity: 0.85 }]}
          onPress={openMeeting}
          accessibilityRole="button"
          accessibilityLabel="Join Live Class"
        >
          <Text style={styles.joinPillText}>Join Live Class</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.teacherRow}>
      <View style={styles.rowLeft}>
        <View style={styles.iconCircleSm}>
          <VideoIcon color="#338A84" size={15} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowTitle}>Online Class Link</Text>
          <Text style={styles.rowSub} numberOfLines={1}>
            {hasLink
              ? `${provider} · ${isDefaultLink ? 'Saved default' : 'Today only'}`
              : 'Add Google Meet or Zoom link'}
          </Text>
        </View>
      </View>
      <Pressable
        style={({ pressed }) => [styles.editLinkBtn, pressed && { opacity: 0.8 }]}
        onPress={onEditPress}
        accessibilityRole="button"
        accessibilityLabel="Set or update online class link"
      >
        <Text style={styles.editLinkBtnText}>{hasLink ? 'Update Link' : 'Set Link'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  teacherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  parentJoinCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#338A84',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 10,
  },
  rowLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  iconCircleSm: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#99F6E4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  rowSub: { fontSize: 11, fontWeight: '500', color: '#475569' },
  editLinkBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#338A84',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  editLinkBtnText: { fontSize: 11.5, fontWeight: '800', color: '#338A84' },
  joinPillBtn: {
    backgroundColor: '#338A84',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  joinPillText: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.52)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: '#CCFBF1',
    elevation: 6,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  modalSub: { fontSize: 12, color: '#64748B' },
  input: {
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  scopeLabel: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  scopeTrack: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  scopeBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  scopeBtnActive: { backgroundColor: '#FFFFFF', elevation: 1 },
  scopeText: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  scopeTextActive: { color: '#338A84', fontWeight: '800' },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  clearBtn: {
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: { fontSize: 12.5, fontWeight: '800', color: '#B91C1C' },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  saveBtn: {
    flex: 1.4,
    backgroundColor: '#338A84',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  saveBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
});
