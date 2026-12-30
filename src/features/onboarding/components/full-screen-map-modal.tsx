import * as React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PinRadiusMap } from './pin-radius-map';

export const RADIUS_PRESETS = ['0.5', '1', '2', '3', '4', '5', '10'];
export const ADDRESS_LABELS = ['Home', 'Office', 'Coaching', 'Other'];

export type SavedAddressDraft = {
  locality: string;
  latitude: string;
  longitude: string;
  locationAddress: string;
  addressLabel: string;
};

function SaveAreaPopup({
  visible,
  locality,
  landmark,
  addressLabel,
  onChangeLocality,
  onChangeLandmark,
  onChangeLabel,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  locality: string;
  landmark: string;
  addressLabel: string;
  onChangeLocality: (val: string) => void;
  onChangeLandmark: (val: string) => void;
  onChangeLabel: (val: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const canSave = locality.trim().length >= 2;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.popupBackdrop}>
        <View style={styles.popupCard}>
          <Text style={styles.popupTitle}>Save Location Details</Text>
          <Text style={styles.popupSub}>Enter your Area / Locality and choose an address label.</Text>

          <Text style={styles.fieldLabel}>
            Area / Locality
            <Text style={styles.asterisk}> *</Text>
          </Text>
          <TextInput
            style={styles.underlineInput}
            value={locality}
            onChangeText={onChangeLocality}
            placeholder="e.g. Boring Road, Patna"
            placeholderTextColor="#64748B"
            autoFocus
          />

          <Text style={styles.fieldLabel}>Address Label</Text>
          <View style={styles.chipsWrap}>
            {ADDRESS_LABELS.map((lbl) => {
              const active = addressLabel === lbl;
              return (
                <Pressable
                  key={lbl}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => onChangeLabel(lbl)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{lbl}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.fieldLabel}>Landmark / Street (Optional)</Text>
          <TextInput
            style={styles.underlineInput}
            value={landmark}
            onChangeText={onChangeLandmark}
            placeholder="Near Shiv Mandir, Lane 2"
            placeholderTextColor="#64748B"
          />

          <View style={styles.popupActions}>
            <Pressable style={styles.cancelBtn} onPress={onCancel}>
              <Text style={styles.cancelBtnText}>Back</Text>
            </Pressable>
            <Pressable
              style={[styles.saveBtn, !canSave && styles.btnDisabled]}
              disabled={!canSave}
              onPress={onConfirm}
            >
              <Text style={styles.saveBtnText}>Save Address</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// eslint-disable-next-line unused-imports/no-unused-vars
function RadiusBottomSheet({
  radiusKm,
  onRadiusChange,
  onSavePress,
}: {
  radiusKm?: string;
  onRadiusChange?: (next: string) => void;
  onSavePress: () => void;
}) {
  return (
    <View style={styles.bottomSheet}>
      {onRadiusChange
        ? (
            <>
              <View style={styles.radiusTitleRow}>
                <Text style={styles.sheetTitle}>Traveling Radius</Text>
                <Text style={styles.radiusBadge}>
                  {radiusKm || '2'}
                  {' '}
                  km
                </Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsHScroll}
              >
                {RADIUS_PRESETS.map((r) => {
                  const active = (radiusKm || '2') === r;
                  return (
                    <Pressable
                      key={r}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => onRadiusChange(r)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {r}
                        {' '}
                        km
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          )
        : null}

      <Pressable style={styles.confirmSaveBtn} onPress={onSavePress}>
        <Text style={styles.confirmSaveText}>Save Location</Text>
      </Pressable>
    </View>
  );
}

function MapTopOverlay({
  locating,
  onClose,
  onGps,
}: {
  locating: boolean;
  onClose: () => void;
  onGps: () => void;
}) {
  return (
    <View style={styles.topOverlay}>
      <Pressable style={styles.closeBtn} onPress={onClose} accessibilityLabel="Close map">
        <Text style={styles.closeBtnText}>✕</Text>
      </Pressable>
      <Pressable style={styles.gpsMiniBtn} onPress={onGps} disabled={locating} accessibilityLabel="Use live GPS">
        {locating
          ? <ActivityIndicator size="small" color="#35D0BA" />
          : <Text style={styles.gpsMiniText}>GPS</Text>}
      </Pressable>
    </View>
  );
}

function FullScreenMapContent({
  initialLat,
  initialLng,
  initialLocality,
  initialLandmark,
  initialLabel,
  radiusKm,
  locating,
  confirmLabel = 'Confirm Location',
  onUseGps,
  onRadiusChange,
  onClose,
  onSave,
}: {
  initialLat: number;
  initialLng: number;
  initialLocality: string;
  initialLandmark: string;
  initialLabel: string;
  radiusKm?: string;
  locating: boolean;
  confirmLabel?: string;
  onUseGps: () => Promise<{ lat: number; lng: number; locality?: string; landmark?: string } | null>;
  onRadiusChange?: (next: string) => void;
  onClose: () => void;
  onSave: (draft: SavedAddressDraft) => void;
}) {
  const [lat, setLat] = React.useState(initialLat);
  const [lng, setLng] = React.useState(initialLng);
  const [showPopup, setShowPopup] = React.useState(false);
  const [locality, setLocality] = React.useState(initialLocality);
  const [landmark, setLandmark] = React.useState(initialLandmark);
  const [label, setLabel] = React.useState(initialLabel || 'Home');

  const handleGps = async () => {
    const res = await onUseGps();
    if (res) {
      setLat(res.lat);
      setLng(res.lng);
      if (res.locality)
        setLocality(res.locality);
      if (res.landmark)
        setLandmark(res.landmark);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.mapArea}>
        <PinRadiusMap
          latitude={lat}
          longitude={lng}
          radiusKm={Math.max(0.2, Number(radiusKm) || 2)}
          pinned={false}
          fullScreen
          onPinMove={(nextLat, nextLng) => {
            setLat(nextLat);
            setLng(nextLng);
          }}
        />
        <MapTopOverlay
          locating={locating}
          onClose={onClose}
          onGps={() => void handleGps()}
        />
      </View>

      <View style={styles.confirmBar}>
        {radiusKm && onRadiusChange
          ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {RADIUS_PRESETS.map(r => (
                  <Pressable
                    key={r}
                    style={[styles.radiusPresetChip, radiusKm === r && styles.radiusPresetChipOn]}
                    onPress={() => onRadiusChange(r)}
                  >
                    <Text style={[styles.radiusPresetText, radiusKm === r && styles.radiusPresetTextOn]}>{`${r} km`}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )
          : null}
        <Text style={styles.confirmHint}>Drag the map to adjust your pin, then tap below.</Text>
        <Pressable style={styles.confirmLocationBtn} onPress={() => setShowPopup(true)}>
          <Text style={styles.confirmLocationText}>{confirmLabel}</Text>
        </Pressable>
      </View>

      <SaveAreaPopup
        visible={showPopup}
        locality={locality}
        landmark={landmark}
        addressLabel={label}
        onChangeLocality={setLocality}
        onChangeLandmark={setLandmark}
        onChangeLabel={setLabel}
        onCancel={() => setShowPopup(false)}
        onConfirm={() => {
          setShowPopup(false);
          onSave({
            locality: locality.trim(),
            latitude: lat.toFixed(6),
            longitude: lng.toFixed(6),
            locationAddress: landmark.trim(),
            addressLabel: label || 'Home',
          });
        }}
      />
    </SafeAreaView>
  );
}

export function FullScreenMapModal(props: {
  visible: boolean;
  initialLat: number;
  initialLng: number;
  initialLocality: string;
  initialLandmark: string;
  initialLabel: string;
  radiusKm?: string;
  locating: boolean;
  confirmLabel?: string;
  onUseGps: () => Promise<{ lat: number; lng: number; locality?: string; landmark?: string } | null>;
  onRadiusChange?: (next: string) => void;
  onClose: () => void;
  onSave: (draft: SavedAddressDraft) => void;
}) {
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose}>
      {props.visible ? <FullScreenMapContent {...props} /> : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A1628' },
  confirmBar: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 10,
    elevation: 10,
  },
  confirmHint: { fontSize: 12, color: '#64748B', fontWeight: '500', textAlign: 'center' },
  confirmLocationBtn: {
    height: 48,
    borderRadius: 13,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmLocationText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  radiusPresetChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' },
  radiusPresetChipOn: { backgroundColor: '#0D9488', borderColor: '#0D9488' },
  radiusPresetText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  radiusPresetTextOn: { color: '#FFFFFF' },
  mapArea: { flex: 1, position: 'relative' },
  topOverlay: {
    position: 'absolute',
    top: 12,
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: 'rgba(16, 29, 54, 0.92)',
    borderWidth: 1,
    borderColor: '#2B416D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  topRightRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gpsMiniBtn: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(16, 29, 54, 0.92)',
    borderWidth: 1,
    borderColor: '#35D0BA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsMiniText: { color: '#35D0BA', fontSize: 12, fontWeight: '800' },
  pinActionBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: '#35D0BA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinActionBtnLocked: { backgroundColor: '#172848', borderWidth: 1, borderColor: '#35D0BA' },
  pinActionText: { color: '#0A182E', fontSize: 13, fontWeight: '800' },
  pinActionTextLocked: { color: '#35D0BA' },
  bottomSheet: {
    backgroundColor: '#101D36',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: '#263B63',
    gap: 12,
  },
  radiusTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  radiusBadge: { color: '#35D0BA', fontSize: 13, fontWeight: '800' },
  chipsHScroll: { flexDirection: 'row', gap: 8, paddingRight: 8 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#172848',
    borderWidth: 1,
    borderColor: '#2B416D',
  },
  chipActive: { backgroundColor: '#0E4C53', borderColor: '#35D0BA' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#CBD5E1' },
  chipTextActive: { color: '#35D0BA' },
  confirmSaveBtn: {
    height: 48,
    borderRadius: 999,
    backgroundColor: '#35D0BA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmSaveText: { color: '#0A182E', fontSize: 15, fontWeight: '800' },
  popupBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
    justifyContent: 'center',
    padding: 20,
  },
  popupCard: {
    backgroundColor: '#101D36',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#2B416D',
    gap: 10,
  },
  popupTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  popupSub: { color: '#94A3B8', fontSize: 12, marginBottom: 4 },
  fieldLabel: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', marginTop: 4 },
  asterisk: { color: '#35D0BA', fontWeight: '800' },
  underlineInput: {
    backgroundColor: 'transparent',
    borderBottomWidth: 1.5,
    borderBottomColor: '#2B416D',
    paddingVertical: 8,
    color: '#FFFFFF',
    fontSize: 14,
  },
  popupActions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2B416D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { color: '#CBD5E1', fontSize: 13, fontWeight: '700' },
  saveBtn: {
    flex: 1.4,
    height: 44,
    borderRadius: 999,
    backgroundColor: '#35D0BA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: { opacity: 0.45 },
  saveBtnText: { color: '#0A182E', fontSize: 14, fontWeight: '800' },
});
