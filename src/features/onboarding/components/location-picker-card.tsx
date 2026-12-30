import type { SavedAddressDraft } from './full-screen-map-modal';
import * as Location from 'expo-location';
import * as React from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { FullScreenMapModal, RADIUS_PRESETS } from './full-screen-map-modal';

export type LocationValue = {
  locality: string;
  latitude: string;
  longitude: string;
  locationAddress: string;
  addressLabel?: string;
};

type SavedAddressItem = SavedAddressDraft & { id: string };

const DEFAULT_PATNA_LAT = 25.5941;
const DEFAULT_PATNA_LNG = 85.1376;

async function fetchLiveGpsCoords(): Promise<{
  lat?: number;
  lng?: number;
  locality?: string;
  landmark?: string;
  error?: string;
}> {
  if (Platform.OS === 'web') {
    const geo = (globalThis as { navigator?: { geolocation?: Geolocation } }).navigator?.geolocation;
    if (!geo)
      return { error: 'Browser GPS is unavailable. Tap Pin on Map instead.' };
    return new Promise((resolve) => {
      geo.getCurrentPosition(
        pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => resolve({ error: 'Could not read GPS location. Tap Pin on Map instead.' }),
        { enableHighAccuracy: true, timeout: 10000 },
      );
    });
  }

  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted')
    return { error: 'Location permission denied. Please allow GPS access in Settings.' };

  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  let locality = '';
  let landmark = '';
  try {
    const places = await Location.reverseGeocodeAsync({
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
    });
    const place = places?.[0];
    if (place) {
      locality = place.subregion || place.district || place.city || place.name || '';
      landmark = [place.name, place.street, place.district, place.city].filter(Boolean).join(', ');
    }
  }
  catch {
    // Reverse geocode optional
  }
  return { lat: pos.coords.latitude, lng: pos.coords.longitude, locality, landmark };
}

function SavedAddressesList({
  items,
  activeId,
  dark,
  onSelect,
  onEdit,
  onRemove,
}: {
  items: SavedAddressItem[];
  activeId: string | null;
  dark: boolean;
  onSelect: (item: SavedAddressItem) => void;
  onEdit: (item: SavedAddressItem) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <View style={styles.addrList}>
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <Pressable
            key={item.id}
            style={[styles.addrCard, dark && styles.addrCardDark, active && styles.addrCardActive]}
            onPress={() => onSelect(item)}
          >
            <View style={styles.addrTopRow}>
              <View style={styles.addrBadge}>
                <Text style={styles.addrBadgeText}>{item.addressLabel || 'Home'}</Text>
              </View>
              <View style={styles.addrActions}>
                <Pressable onPress={() => onEdit(item)} hitSlop={8}>
                  <Text style={styles.editLink}>Edit</Text>
                </Pressable>
                {items.length > 1
                  ? (
                      <Pressable onPress={() => onRemove(item.id)} hitSlop={8}>
                        <Text style={styles.removeLink}>Remove</Text>
                      </Pressable>
                    )
                  : null}
              </View>
            </View>
            <Text style={[styles.addrLocality, dark && styles.textWhite]}>{item.locality}</Text>
            {item.locationAddress
              ? <Text style={styles.addrSub}>{item.locationAddress}</Text>
              : null}
          </Pressable>
        );
      })}
    </View>
  );
}

function RadiusQuickBar({
  radiusKm,
  dark,
  onRadiusChange,
}: {
  radiusKm: string;
  dark: boolean;
  onRadiusChange: (next: string) => void;
}) {
  return (
    <View style={styles.radiusBlock}>
      <Text style={[styles.label, dark && styles.textMuted]}>
        Traveling Radius:
        {' '}
        <Text style={styles.radiusValue}>
          {radiusKm || '2'}
          {' '}
          km
        </Text>
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsHScroll}>
        {RADIUS_PRESETS.map((r) => {
          const active = (radiusKm || '2') === r;
          return (
            <Pressable
              key={r}
              style={[styles.chip, dark && styles.chipDark, active && styles.chipActive]}
              onPress={() => onRadiusChange(r)}
            >
              <Text style={[styles.chipText, dark && styles.chipTextDark, active && styles.chipTextActive]}>
                {r}
                {' '}
                km
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function initialAddressesFromValue(value: LocationValue): SavedAddressItem[] {
  if (value.locality && value.latitude && value.longitude) {
    return [{
      id: 'addr-1',
      locality: value.locality,
      latitude: value.latitude,
      longitude: value.longitude,
      locationAddress: value.locationAddress,
      addressLabel: value.addressLabel || 'Home',
    }];
  }
  return [];
}

function LocationHeaderActions({
  dark,
  locating,
  hasPin,
  onUseGps,
  onOpenPin,
}: {
  dark: boolean;
  locating: boolean;
  hasPin: boolean;
  onUseGps: () => void;
  onOpenPin: () => void;
}) {
  return (
    <>
      <View style={styles.gpsRow}>
        <View style={styles.gpsTextCol}>
          <Text style={[styles.cardTitle, dark && styles.textWhite]}>Live GPS Location *</Text>
          <Text style={[styles.cardSub, dark && styles.textMuted]}>
            Use live GPS or pin your location on full-screen map
          </Text>
        </View>
      </View>

      <View style={styles.actionRow}>
        <Pressable style={styles.gpsBtn} onPress={onUseGps} disabled={locating}>
          {locating
            ? <ActivityIndicator size="small" color="#0A182E" />
            : <Text style={styles.gpsBtnText}>Use Live GPS</Text>}
        </Pressable>
        <Pressable style={[styles.pinBtn, dark && styles.pinBtnDark]} onPress={onOpenPin}>
          <Text style={[styles.pinBtnText, dark && styles.textWhite]}>
            {hasPin ? '+ Add Address' : 'Pin on Map'}
          </Text>
        </Pressable>
      </View>
    </>
  );
}

function resolveModalCoords(editingItem: SavedAddressItem | undefined, value: LocationValue) {
  const latStr = editingItem?.latitude ?? value.latitude;
  const lngStr = editingItem?.longitude ?? value.longitude;
  const parsedLat = Number(latStr);
  const parsedLng = Number(lngStr);
  return {
    lat: Number.isFinite(parsedLat) && latStr ? parsedLat : DEFAULT_PATNA_LAT,
    lng: Number.isFinite(parsedLng) && lngStr ? parsedLng : DEFAULT_PATNA_LNG,
  };
}

export function LocationPickerCard({
  value,
  variant = 'light',
  radiusKm,
  onRadiusChange,
  onChange,
}: {
  value: LocationValue;
  variant?: 'light' | 'dark';
  radiusKm?: string;
  onRadiusChange?: (next: string) => void;
  onChange: (next: LocationValue) => void;
}) {
  const dark = variant === 'dark';
  const [locating, setLocating] = React.useState(false);
  const [gpsError, setGpsError] = React.useState<string | null>(null);
  const [mapOpen, setMapOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [addresses, setAddresses] = React.useState<SavedAddressItem[]>(() => initialAddressesFromValue(value));
  const [activeId, setActiveId] = React.useState<string | null>(addresses[0]?.id ?? null);

  const handleUseGps = async () => {
    setGpsError(null);
    setLocating(true);
    const res = await fetchLiveGpsCoords().catch(() => ({ error: 'Unable to fetch GPS.' }));
    setLocating(false);
    if ('error' in res && (res.error || !('lat' in res) || res.lat == null || res.lng == null)) {
      setGpsError(res.error || 'Unable to fetch GPS.');
      return null;
    }
    const coords = res as { lat: number; lng: number; locality?: string; landmark?: string };
    onChange({
      ...value,
      latitude: coords.lat.toFixed(6),
      longitude: coords.lng.toFixed(6),
      locality: value.locality || coords.locality || '',
      locationAddress: value.locationAddress || coords.landmark || '',
    });
    return coords;
  };

  const editingItem = addresses.find(a => a.id === editingId);
  const { lat: modalLat, lng: modalLng } = resolveModalCoords(editingItem, value);
  const hasPin = Boolean(value.latitude.trim() && value.longitude.trim() && value.locality.trim());

  return (
    <View style={[styles.card, dark && styles.cardDark]}>
      <LocationHeaderActions
        dark={dark}
        locating={locating}
        hasPin={hasPin}
        onUseGps={() => {
          setEditingId(null);
          void handleUseGps().then(() => setMapOpen(true));
        }}
        onOpenPin={() => {
          setEditingId(null);
          setMapOpen(true);
        }}
      />
      {gpsError ? <Text style={styles.errorText}>{gpsError}</Text> : null}
      {addresses.length > 0 && (
        <SavedAddressesList
          items={addresses}
          activeId={activeId}
          dark={dark}
          onSelect={(item) => {
            setActiveId(item.id);
            onChange(item);
          }}
          onEdit={(item) => {
            setEditingId(item.id);
            setMapOpen(true);
          }}
          onRemove={(id) => {
            const next = addresses.filter(a => a.id !== id);
            setAddresses(next);
            if (activeId === id && next[0]) {
              setActiveId(next[0].id);
              onChange(next[0]);
            }
          }}
        />
      )}
      {hasPin && onRadiusChange && (
        <RadiusQuickBar radiusKm={radiusKm ?? '2'} dark={dark} onRadiusChange={onRadiusChange} />
      )}
      <FullScreenMapModal
        visible={mapOpen}
        initialLat={modalLat}
        initialLng={modalLng}
        initialLocality={editingItem?.locality ?? (editingId ? '' : value.locality)}
        initialLandmark={editingItem?.locationAddress ?? (editingId ? '' : value.locationAddress)}
        initialLabel={editingItem?.addressLabel ?? 'Home'}
        radiusKm={radiusKm}
        locating={locating}
        onUseGps={handleUseGps}
        onRadiusChange={onRadiusChange}
        onClose={() => setMapOpen(false)}
        onSave={(draft) => {
          setMapOpen(false);
          const id = editingId || `addr-${Date.now()}`;
          setAddresses(prev => (editingId ? prev.map(a => (a.id === id ? { ...draft, id } : a)) : [...prev, { ...draft, id }]));
          setActiveId(id);
          onChange(draft);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  cardDark: {
    backgroundColor: '#152544',
    borderColor: '#263B63',
  },
  gpsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  gpsTextCol: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  cardSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  textWhite: { color: '#FFFFFF' },
  textMuted: { color: '#94A3B8' },
  actionRow: { flexDirection: 'row', gap: 10 },
  gpsBtn: {
    flex: 1,
    height: 44,
    backgroundColor: '#35D0BA',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsBtnText: { color: '#0A182E', fontSize: 13, fontWeight: '800' },
  pinBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinBtnDark: { backgroundColor: '#0F1C33', borderColor: '#2B416D' },
  pinBtnText: { color: '#0F172A', fontSize: 13, fontWeight: '700' },
  errorText: { color: '#B45309', fontSize: 12, backgroundColor: '#FEF3C7', padding: 8, borderRadius: 8 },
  addrList: { gap: 8 },
  addrCard: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  addrCardDark: { backgroundColor: '#0E1A30', borderColor: '#263B63' },
  addrCardActive: { borderColor: '#35D0BA', backgroundColor: '#0E3342' },
  addrTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  addrBadge: {
    backgroundColor: 'rgba(53, 208, 186, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  addrBadgeText: { color: '#35D0BA', fontSize: 11, fontWeight: '700' },
  addrActions: { flexDirection: 'row', gap: 14 },
  editLink: { color: '#35D0BA', fontSize: 12, fontWeight: '700' },
  removeLink: { color: '#F87171', fontSize: 12, fontWeight: '600' },
  addrLocality: { fontSize: 14, fontWeight: '700', color: '#0F172A', marginTop: 2 },
  addrSub: { fontSize: 12, color: '#94A3B8' },
  radiusBlock: { gap: 8, marginTop: 2 },
  label: { fontSize: 12, fontWeight: '700', color: '#475569' },
  radiusValue: { color: '#35D0BA', fontWeight: '800' },
  chipsHScroll: { flexDirection: 'row', gap: 8, paddingRight: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  chipDark: { backgroundColor: '#0F1C33', borderColor: '#2B416D' },
  chipActive: { backgroundColor: '#0E4C53', borderColor: '#35D0BA' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  chipTextDark: { color: '#CBD5E1' },
  chipTextActive: { color: '#35D0BA' },
});
