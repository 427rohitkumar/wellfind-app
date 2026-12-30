import { Image } from 'expo-image';
import * as React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { WebView } from 'react-native-webview';

export type PinRole = 'teacher' | 'parent' | 'student';

const PIN_AVATARS: Record<PinRole, number> = {
  teacher: require('../../../../assets/Teacher-Guiding-Student-at-Whiteboard.png'),
  parent: require('../../../../assets/parents-with-child.png'),
  student: require('../../../../assets/student-with-book.png'),
};

function LocationTeardropPin({ role, pinned }: { role: PinRole; pinned: boolean }) {
  const fill = pinned ? '#10B981' : '#35D0BA';
  return (
    <View style={styles.teardropBox}>
      <Svg width={48} height={58} viewBox="0 0 44 54" fill="none">
        <Path
          d="M22 2C11.5 2 3 10.4 3 20.8C3 34.4 22 52 22 52C22 52 41 34.4 41 20.8C41 10.4 32.5 2 22 2Z"
          fill={fill}
        />
      </Svg>
      <Image source={PIN_AVATARS[role]} style={styles.pinAvatar} contentFit="cover" />
    </View>
  );
}

function buildPinMapHtml(opts: { lat: number; lng: number; radiusKm: number; pinned: boolean }) {
  const { lat, lng, radiusKm, pinned } = opts;
  // Convert road/gali traveling distance (km) to straight-line circle radius (~1.4x urban detour factor)
  const radiusMeters = Math.max(80, Math.round((radiusKm / 1.4) * 1000));
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #0E1A30; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const PATNA_BOUNDS = L.latLngBounds([25.44, 84.92], [25.74, 85.34]);
    const map = L.map('map', {
      zoomControl: false,
      attributionControl: false,
      minZoom: 12,
      maxZoom: 19,
      maxBounds: PATNA_BOUNDS,
      maxBoundsViscosity: 1.0
    }).setView([${lat}, ${lng}], 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      bounds: PATNA_BOUNDS
    }).addTo(map);

    const circle = L.circle([${lat}, ${lng}], {
      radius: ${radiusMeters},
      color: '#0D9488',
      weight: 2,
      opacity: ${pinned ? 1 : 0},
      fillColor: '#35D0BA',
      fillOpacity: ${pinned ? 0.18 : 0}
    }).addTo(map);

    if (${pinned ? 'true' : 'false'}) {
      map.fitBounds(circle.getBounds(), { padding: [36, 36] });
    }

    let suppressMove = false;

    map.on('move', function() {
      circle.setLatLng(map.getCenter());
    });

    map.on('moveend', function() {
      if (suppressMove) {
        suppressMove = false;
        return;
      }
      const c = map.getCenter();
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'pin_moved',
          lat: Number(c.lat.toFixed(6)),
          lng: Number(c.lng.toFixed(6))
        }));
      }
    });

    window.__updatePinMap = function(newLat, newLng, newRadiusKm, isPinned, recenter, canDrag) {
      const m = Math.max(80, Math.round(((Number(newRadiusKm) || 0.5) / 1.4) * 1000));
      circle.setRadius(m);
      circle.setStyle({
        opacity: isPinned ? 1 : 0,
        fillOpacity: isPinned ? 0.18 : 0
      });
      if (isPinned && !canDrag) {
        map.dragging.disable();
      } else {
        map.dragging.enable();
      }
      if (recenter) {
        suppressMove = true;
        circle.setLatLng([newLat, newLng]);
        map.setView([newLat, newLng], map.getZoom(), { animate: false });
      }
      if (isPinned) {
        suppressMove = true;
        map.fitBounds(circle.getBounds(), { padding: [36, 36], animate: false });
      }
    };
  </script>
</body>
</html>`;
}

export function PinRadiusMap({
  latitude,
  longitude,
  radiusKm,
  pinned,
  allowDrag = false,
  fullScreen = false,
  pinRole = 'teacher',
  onPinMove,
}: {
  latitude: number;
  longitude: number;
  radiusKm: number;
  pinned: boolean;
  allowDrag?: boolean;
  fullScreen?: boolean;
  pinRole?: PinRole;
  onPinMove: (lat: number, lng: number) => void;
}) {
  const webRef = React.useRef<WebView>(null);
  const initialRef = React.useRef({ lat: latitude, lng: longitude, radiusKm, pinned, allowDrag });
  const prevCoordsRef = React.useRef({ lat: latitude, lng: longitude });

  const html = React.useMemo(
    () => buildPinMapHtml(initialRef.current),
    [],
  );

  React.useEffect(() => {
    const movedExternally = Math.abs(prevCoordsRef.current.lat - latitude) > 0.00001
      || Math.abs(prevCoordsRef.current.lng - longitude) > 0.00001;
    prevCoordsRef.current = { lat: latitude, lng: longitude };
    const js = `window.__updatePinMap && window.__updatePinMap(${latitude}, ${longitude}, ${radiusKm}, ${pinned}, ${movedExternally}, ${allowDrag}); true;`;
    webRef.current?.injectJavaScript(js);
  }, [latitude, longitude, radiusKm, pinned, allowDrag]);

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.webFallback, fullScreen && styles.fullWrap]}>
        <Text style={styles.webFallbackText}>
          Pin:
          {' '}
          {latitude.toFixed(5)}
          ,
          {' '}
          {longitude.toFixed(5)}
          {pinned ? ` · Radius: ${radiusKm} km` : ''}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.mapWrap, fullScreen && styles.fullWrap]}>
      <WebView
        ref={webRef}
        source={{ html }}
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
        nestedScrollEnabled
        scrollEnabled={false}
        onMessage={(event) => {
          try {
            const msg = JSON.parse(event.nativeEvent.data) as { type?: string; lat?: number; lng?: number };
            if (msg.type === 'pin_moved' && typeof msg.lat === 'number' && typeof msg.lng === 'number') {
              prevCoordsRef.current = { lat: msg.lat, lng: msg.lng };
              onPinMove(msg.lat, msg.lng);
            }
          }
          catch {
            // ignore malformed message
          }
        }}
      />
      <View pointerEvents="none" style={styles.centerPinWrap}>
        <LocationTeardropPin role={pinRole} pinned={pinned} />
        <View style={styles.pinShadow} />
      </View>
      {!pinned
        ? (
            <View pointerEvents="none" style={styles.hintBadge}>
              <Text style={styles.hintText}>Move map to place pin, then tap Pin Here</Text>
            </View>
          )
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  mapWrap: {
    height: 220,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#2B416D',
    backgroundColor: '#0E1A30',
    position: 'relative',
  },
  fullWrap: { flex: 1, height: undefined, borderRadius: 0, borderWidth: 0 },
  webview: { flex: 1, backgroundColor: '#0E1A30' },
  centerPinWrap: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -24,
    marginTop: -58,
    alignItems: 'center',
  },
  teardropBox: {
    width: 48,
    height: 58,
    alignItems: 'center',
    position: 'relative',
  },
  pinAvatar: {
    position: 'absolute',
    top: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  pinShadow: { width: 14, height: 4, borderRadius: 999, backgroundColor: 'rgba(10, 24, 46, 0.45)', marginTop: -2 },
  hintBadge: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    backgroundColor: 'rgba(16, 29, 54, 0.9)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2B416D',
  },
  hintText: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  webFallback: {
    height: 140,
    backgroundColor: '#0E1A30',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  webFallbackText: { color: '#CBD5E1', fontSize: 13, fontWeight: '600' },
});
