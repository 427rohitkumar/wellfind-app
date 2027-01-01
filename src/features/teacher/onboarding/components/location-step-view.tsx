import type { LocationValue } from '@/features/onboarding/components/location-picker-card';
import type { PinRole } from '@/features/onboarding/components/pin-radius-map';
import * as Location from 'expo-location';
import * as React from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { showMessage } from 'react-native-flash-message';

import Svg, { Circle, Line, Path, Polygon } from 'react-native-svg';
import { ArrowLeft, ArrowRight } from '@/components/ui/icons';
import { PinRadiusMap } from '@/features/onboarding/components/pin-radius-map';

const DEFAULT_LAT = 25.5941;
const DEFAULT_LNG = 85.1376;
const PRESET_RADII = ['0.5', '1', '2', '3', '5', '10'];
const ADDRESS_LABELS = ['Home', 'Office', 'Coaching', 'Other'];

function CrosshairIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="7" stroke="#0F172A" strokeWidth="2" />
      <Circle cx="12" cy="12" r="2.2" fill="#0F172A" />
      <Line x1="12" y1="2" x2="12" y2="5" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
      <Line x1="12" y1="19" x2="12" y2="22" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
      <Line x1="2" y1="12" x2="5" y2="12" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
      <Line x1="19" y1="12" x2="22" y2="12" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

function NavigationArrowIcon() {
  return (
    <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
      <Polygon
        points="3 11 22 2 13 21 11 13 3 11"
        stroke="#0A182E"
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <Path d="M11 13L22 2" stroke="#0A182E" strokeWidth="1.5" />
    </Svg>
  );
}

function SaveLocationPopup({
  visible,
  locality,
  landmark,
  addressLabel,
  submitting,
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
  submitting: boolean;
  onChangeLocality: (val: string) => void;
  onChangeLandmark: (val: string) => void;
  onChangeLabel: (val: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const canSave = locality.trim().length >= 2 && !submitting;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.popupBackdrop}>
        <View style={styles.popupCard}>
          <Text style={styles.popupTitle}>Confirm Area & Address</Text>
          <Text style={styles.popupSub}>Enter your Area / Locality to save this location.</Text>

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
          />

          <Text style={styles.fieldLabel}>Address Label</Text>
          <View style={styles.labelChipsRow}>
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
              {submitting
                ? <ActivityIndicator size="small" color="#0A182E" />
                : <Text style={styles.saveBtnText}>Save & Complete</Text>}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

async function getPositionWithFallback(): Promise<Location.LocationObject | null> {
  const withTimeout = <T,>(p: Promise<T>, ms: number) =>
    Promise.race([p, new Promise<null>(resolve => setTimeout(() => resolve(null), ms))]);

  const high = await withTimeout(
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
    7000,
  ).catch(() => null);
  if (high)
    return high;

  const balanced = await withTimeout(
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
    6000,
  ).catch(() => null);
  if (balanced)
    return balanced;

  return Location.getLastKnownPositionAsync({ maxAge: 120000 }).catch(() => null);
}

const PLUS_CODE_RE = /^[A-Z0-9]{4,8}\+[A-Z0-9]{2,4}$/i;

function cleanGeoPart(val?: string | null): string {
  const s = (val ?? '').trim();
  if (!s || PLUS_CODE_RE.test(s))
    return '';
  return s;
}

async function reverseGeocodeCoords(lat: number, lng: number): Promise<{ locality: string; fullAddress: string }> {
  if (Platform.OS === 'web')
    return { locality: '', fullAddress: '' };
  try {
    const places = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    const p = places?.[0];
    if (!p)
      return { locality: '', fullAddress: '' };
    const locality = cleanGeoPart(p.district)
      || cleanGeoPart(p.street)
      || cleanGeoPart(p.subregion)
      || cleanGeoPart(p.name)
      || cleanGeoPart(p.city);
    const rawParts = [p.name, p.street, p.district, p.subregion, p.city, p.region, p.postalCode]
      .map(cleanGeoPart)
      .filter(Boolean);
    const uniqueParts = rawParts.filter((item, idx) => rawParts.indexOf(item) === idx);
    return { locality, fullAddress: uniqueParts.join(', ') };
  }
  catch {
    return { locality: '', fullAddress: '' };
  }
}

async function fetchCurrentPosition(): Promise<{
  lat?: number;
  lng?: number;
  locality?: string;
  landmark?: string;
  error?: string;
}> {
  if (Platform.OS === 'web') {
    const geo = (globalThis as { navigator?: { geolocation?: Geolocation } }).navigator?.geolocation;
    if (!geo)
      return { error: 'Browser GPS is unavailable.' };
    return new Promise((resolve) => {
      geo.getCurrentPosition(
        pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, locality: '', landmark: '' }),
        () => resolve({ error: 'Could not read browser location.' }),
        { enableHighAccuracy: true, timeout: 10000 },
      );
    });
  }

  const servicesEnabled = await Location.hasServicesEnabledAsync().catch(() => true);
  if (!servicesEnabled)
    return { error: 'Please turn ON Location / GPS in your phone settings.' };

  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted')
    return { error: 'Location permission denied. Allow location access in Settings.' };

  const pos = await getPositionWithFallback();
  if (!pos)
    return { error: 'GPS signal weak. Move near a window or drag the map pin manually.' };

  const geo = await reverseGeocodeCoords(pos.coords.latitude, pos.coords.longitude);
  return {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    locality: geo.locality,
    landmark: geo.fullAddress,
  };
}

function LocationBottomPanel({
  radiusKm,
  radNum,
  radiusTitle = 'Traveling Radius',
  completeLabel = 'Complete',
  locality,
  fullAddress,
  resolvingAddress,
  locating,
  submitting,
  onRadiusChange,
  onUseGps,
  onBack,
  onCompletePress,
}: {
  radiusKm: string;
  radNum: number;
  radiusTitle?: string;
  completeLabel?: string;
  locality: string;
  fullAddress: string;
  resolvingAddress: boolean;
  locating: boolean;
  submitting: boolean;
  onRadiusChange: (next: string) => void;
  onUseGps: () => void;
  onBack: () => void;
  onCompletePress: () => void;
}) {
  return (
    <View style={styles.bottomPanel}>
      <View style={styles.radiusHeader}>
        <Text style={styles.radiusTitle}>{radiusTitle}</Text>
        <Text style={styles.radiusValue}>
          <Text style={styles.radiusNum}>{radiusKm || '0.5'}</Text>
          {' '}
          km
        </Text>
      </View>

      <View style={styles.chipsRow}>
        {PRESET_RADII.map((r) => {
          const active = String(radNum) === r;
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
      </View>

      <View style={styles.addressBox}>
        <View style={styles.addressDot} />
        <View style={styles.addressTextCol}>
          <Text style={styles.addressTitle} numberOfLines={1}>
            {resolvingAddress ? 'Detecting address...' : (locality || 'Pinned Location')}
          </Text>
          <Text style={styles.addressSub} numberOfLines={2}>
            {fullAddress || 'Drag map pin or tap Live GPS to detect area, district & state'}
          </Text>
        </View>
      </View>

      <Pressable style={styles.gpsCta} onPress={onUseGps} disabled={locating}>
        {locating
          ? <ActivityIndicator size="small" color="#0A182E" />
          : (
              <View style={styles.gpsCtaInner}>
                <NavigationArrowIcon />
                <Text style={styles.gpsCtaText}>Use Live GPS Location</Text>
              </View>
            )}
      </Pressable>

      <View style={styles.footerRow}>
        <Pressable style={styles.backIconBtn} onPress={onBack} hitSlop={8}>
          <ArrowLeft width={20} height={20} color="#CBD5E1" />
        </Pressable>
        <Pressable style={styles.completeBtn} onPress={onCompletePress} disabled={submitting}>
          <View style={styles.completeInner}>
            <Text style={styles.completeText}>{completeLabel}</Text>
            <ArrowRight color="#35D0BA" width={11} height={16} />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

function parseCoordsAndRadius(location: LocationValue, radiusKm: string) {
  const latNum = Number(location.latitude);
  const lngNum = Number(location.longitude);
  return {
    mapLat: Number.isFinite(latNum) && location.latitude.trim() ? latNum : DEFAULT_LAT,
    mapLng: Number.isFinite(lngNum) && location.longitude.trim() ? lngNum : DEFAULT_LNG,
    radNum: Math.max(0.2, Number(radiusKm) || 0.5),
  };
}

function useLocationStepActions(
  location: LocationValue,
  onLocationChange: (next: LocationValue) => void,
) {
  const [locating, setLocating] = React.useState(false);
  const [resolvingAddress, setResolvingAddress] = React.useState(false);
  const locRef = React.useRef(location);
  locRef.current = location;
  const geocodeSeqRef = React.useRef(0);

  const handlePinMove = (lat: number, lng: number) => {
    const seq = ++geocodeSeqRef.current;
    onLocationChange({
      ...locRef.current,
      latitude: lat.toFixed(6),
      longitude: lng.toFixed(6),
    });
    if (Platform.OS === 'web')
      return;
    setResolvingAddress(true);
    void reverseGeocodeCoords(lat, lng).then((geo) => {
      if (geocodeSeqRef.current !== seq)
        return;
      setResolvingAddress(false);
      if (geo.locality || geo.fullAddress) {
        onLocationChange({
          ...locRef.current,
          latitude: lat.toFixed(6),
          longitude: lng.toFixed(6),
          locality: geo.locality || locRef.current.locality,
          locationAddress: geo.fullAddress || locRef.current.locationAddress,
        });
      }
    });
  };

  const handleUseGps = async () => {
    setLocating(true);
    try {
      const res = await fetchCurrentPosition();
      if (res.error || res.lat == null || res.lng == null) {
        showMessage({ message: res.error || 'Could not capture GPS location.', type: 'danger' });
        return;
      }
      onLocationChange({
        ...locRef.current,
        latitude: res.lat.toFixed(6),
        longitude: res.lng.toFixed(6),
        locality: res.locality || locRef.current.locality,
        locationAddress: res.landmark || locRef.current.locationAddress,
      });
      showMessage({
        message: res.locality ? `Pinned at ${res.locality}` : 'Live GPS location captured!',
        type: 'success',
      });
    }
    finally {
      setLocating(false);
    }
  };

  React.useEffect(() => {
    if (Platform.OS === 'web' || locRef.current.locality.trim())
      return;
    let active = true;
    void Location.getForegroundPermissionsAsync()
      .then(async ({ status }) => {
        if (!active || status !== 'granted')
          return;
        const pos = await getPositionWithFallback();
        if (!active || !pos)
          return;
        const geo = await reverseGeocodeCoords(pos.coords.latitude, pos.coords.longitude);
        if (!active)
          return;
        if (geo.locality || geo.fullAddress) {
          onLocationChange({
            ...locRef.current,
            latitude: pos.coords.latitude.toFixed(6),
            longitude: pos.coords.longitude.toFixed(6),
            locality: geo.locality || locRef.current.locality,
            locationAddress: geo.fullAddress || locRef.current.locationAddress,
          });
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  return { locating, resolvingAddress, handlePinMove, handleUseGps };
}

export function LocationStepView({
  location,
  radiusKm,
  radiusTitle,
  completeLabel,
  pinRole = 'teacher',
  submitting,
  onLocationChange,
  onRadiusChange,
  onBack,
  onComplete,
}: {
  location: LocationValue;
  radiusKm: string;
  radiusTitle?: string;
  completeLabel?: string;
  pinRole?: PinRole;
  submitting: boolean;
  onLocationChange: (next: LocationValue) => void;
  onRadiusChange: (next: string) => void;
  onBack: () => void;
  onComplete: () => void;
}) {
  const [showPopup, setShowPopup] = React.useState(false);
  const { locating, resolvingAddress, handlePinMove, handleUseGps } = useLocationStepActions(
    location,
    onLocationChange,
  );
  const { mapLat, mapLng, radNum } = parseCoordsAndRadius(location, radiusKm);

  return (
    <View style={styles.root}>
      <View style={styles.mapWrap}>
        <PinRadiusMap
          latitude={mapLat}
          longitude={mapLng}
          radiusKm={radNum}
          pinned
          allowDrag
          fullScreen
          pinRole={pinRole}
          onPinMove={handlePinMove}
        />
        <Pressable style={styles.floatingGpsBtn} onPress={() => void handleUseGps()} disabled={locating}>
          {locating ? <ActivityIndicator size="small" color="#0F172A" /> : <CrosshairIcon />}
        </Pressable>
      </View>

      <LocationBottomPanel
        radiusKm={radiusKm}
        radNum={radNum}
        radiusTitle={radiusTitle}
        completeLabel={completeLabel}
        locality={location.locality}
        fullAddress={location.locationAddress}
        resolvingAddress={resolvingAddress}
        locating={locating}
        submitting={submitting}
        onRadiusChange={onRadiusChange}
        onUseGps={() => void handleUseGps()}
        onBack={onBack}
        onCompletePress={() => {
          if (!location.latitude.trim() || !location.longitude.trim()) {
            onLocationChange({
              ...location,
              latitude: mapLat.toFixed(6),
              longitude: mapLng.toFixed(6),
            });
          }
          setShowPopup(true);
        }}
      />

      <SaveLocationPopup
        visible={showPopup}
        locality={location.locality}
        landmark={location.locationAddress}
        addressLabel={location.addressLabel || 'Home'}
        submitting={submitting}
        onChangeLocality={locality => onLocationChange({ ...location, locality })}
        onChangeLandmark={locationAddress => onLocationChange({ ...location, locationAddress })}
        onChangeLabel={addressLabel => onLocationChange({ ...location, addressLabel })}
        onCancel={() => setShowPopup(false)}
        onConfirm={() => {
          setShowPopup(false);
          onComplete();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  mapWrap: { flex: 1, position: 'relative' },
  floatingGpsBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  bottomPanel: {
    backgroundColor: '#0F1C34',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
    gap: 9,
    borderTopWidth: 1,
    borderTopColor: '#1E3256',
  },
  radiusHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  radiusTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  radiusValue: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  radiusNum: { color: '#35D0BA', fontSize: 16, fontWeight: '800' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2B416D',
    backgroundColor: '#142442',
  },
  chipActive: { borderColor: '#35D0BA', backgroundColor: '#0E4C53' },
  chipText: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#35D0BA', fontWeight: '700' },
  addressBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#152544',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  addressDot: {
    width: 9,
    height: 9,
    borderRadius: 999,
    backgroundColor: '#35D0BA',
    marginTop: 4,
  },
  addressTextCol: { flex: 1, gap: 2 },
  addressTitle: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  addressSub: { color: '#94A3B8', fontSize: 11, lineHeight: 15 },
  gpsCta: {
    height: 40,
    borderRadius: 999,
    backgroundColor: '#35D0BA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsCtaInner: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  gpsCtaText: { color: '#0A182E', fontSize: 13, fontWeight: '800' },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  backIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2B416D',
    backgroundColor: '#172848',
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeBtn: {
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 999,
    backgroundColor: '#172848',
    borderWidth: 1,
    borderColor: '#35D0BA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  completeText: { color: '#35D0BA', fontSize: 14, fontWeight: '800' },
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
  labelChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
