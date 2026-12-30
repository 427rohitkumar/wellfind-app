import * as Location from 'expo-location';
import * as React from 'react';
import { Linking, Pressable, StyleSheet, Text } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import Svg, { Path } from 'react-native-svg';

export type MapCoords = {
  latitude: number;
  longitude: number;
};

function NavArrowIcon({ color = '#338A84', size = 15 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 11l19-9-9 19-2-8-8-2z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * Opens Google Maps turn-by-turn directions from teacher coordinates to student/parent coordinates.
 * Falls back to device last-known GPS when origin isn't preloaded.
 */
export async function openGoogleMapsDirections({
  origin,
  destination,
}: {
  origin?: MapCoords | null;
  destination?: MapCoords | null;
}) {
  if (!destination || typeof destination.latitude !== 'number' || typeof destination.longitude !== 'number') {
    showMessage({ message: 'Student home location pin is not available yet.', type: 'warning' });
    return;
  }

  let start: MapCoords | null | undefined = origin;
  if (!start) {
    try {
      const perm = await Location.getForegroundPermissionsAsync();
      if (perm.granted) {
        const last = await Location.getLastKnownPositionAsync();
        if (last?.coords) {
          start = { latitude: last.coords.latitude, longitude: last.coords.longitude };
        }
      }
    }
    catch {
      // let Google Maps auto-use current location
    }
  }

  const destParam = `${destination.latitude},${destination.longitude}`;
  const originParam = start && typeof start.latitude === 'number' && typeof start.longitude === 'number'
    ? `&origin=${start.latitude},${start.longitude}`
    : '';
  const url = `https://www.google.com/maps/dir/?api=1&destination=${destParam}${originParam}&travelmode=driving`;

  try {
    await Linking.openURL(url);
  }
  catch {
    showMessage({ message: 'Could not open Google Maps.', type: 'danger' });
  }
}

export function NavigateMapsButton({
  origin,
  destination,
  label = 'Navigate in Google Maps',
  compact = false,
}: {
  origin?: MapCoords | null;
  destination?: MapCoords | null;
  label?: string;
  compact?: boolean;
}) {
  if (!destination || typeof destination.latitude !== 'number' || typeof destination.longitude !== 'number') {
    return null;
  }

  return (
    <Pressable
      style={[styles.btn, compact && styles.btnCompact]}
      onPress={() => void openGoogleMapsDirections({ origin, destination })}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <NavArrowIcon color="#338A84" size={compact ? 14 : 15} />
      <Text style={[styles.text, compact && styles.textCompact]}>{label}</Text>
    </Pressable>
  );
}

export function NavigateMapsIconButton({
  origin,
  destination,
  size = 30,
}: {
  origin?: MapCoords | null;
  destination?: MapCoords | null;
  size?: number;
}) {
  if (!destination || typeof destination.latitude !== 'number' || typeof destination.longitude !== 'number') {
    return null;
  }

  return (
    <Pressable
      style={[
        styles.iconBtn,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
      onPress={() => void openGoogleMapsDirections({ origin, destination })}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Navigate to student home in Google Maps"
    >
      <NavArrowIcon color="#338A84" size={14} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  iconBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 11,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  btnCompact: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  text: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F766E',
  },
  textCompact: {
    fontSize: 12,
  },
});
