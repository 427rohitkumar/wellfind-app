import type { TeacherDemoRequest } from './requests-data';
import * as React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { formatDistance } from '@/lib/format-distance';

function buildDistanceMapHtml(opts: {
  tLat: number;
  tLng: number;
  pLat: number;
  pLng: number;
  requesterType: string;
}) {
  const payload = JSON.stringify(opts);
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #F1F5F9; }
    .pin-drop {
      width: 34px; height: 34px; border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      box-shadow: 0 3px 8px rgba(15, 23, 42, 0.32);
      display: flex; align-items: center; justify-content: center;
    }
    .pin-drop-t { background: #0D9488; }
    .pin-drop-p { background: #2563EB; }
    .pin-inner {
      width: 24px; height: 24px; border-radius: 999px; transform: rotate(45deg);
      background: #FFFFFF; font-family: sans-serif; font-size: 12px; font-weight: 900;
      display: flex; align-items: center; justify-content: center;
    }
    .pin-inner-t { color: #0D9488; }
    .pin-inner-p { color: #2563EB; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const d = ${payload};
    const map = L.map('map', {
      zoomControl: false, attributionControl: false, dragging: false,
      touchZoom: false, scrollWheelZoom: false, doubleClickZoom: false
    }).setView([d.pLat, d.pLng], 14);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
    const tIcon = L.divIcon({
      className: '',
      html: '<div class="pin-drop pin-drop-t"><div class="pin-inner pin-inner-t">U</div></div>',
      iconSize: [34, 42],
      iconAnchor: [17, 40]
    });
    const reqChar = d.requesterType === 'Student' ? 'S' : 'P';
    const pIcon = L.divIcon({
      className: '',
      html: '<div class="pin-drop pin-drop-p"><div class="pin-inner pin-inner-p">' + reqChar + '</div></div>',
      iconSize: [34, 42],
      iconAnchor: [17, 40]
    });
    L.marker([d.tLat, d.tLng], { icon: tIcon }).addTo(map);
    L.marker([d.pLat, d.pLng], { icon: pIcon }).addTo(map);
    L.polyline([[d.tLat, d.tLng], [d.pLat, d.pLng]], { color: '#0D9488', weight: 2.5, dashArray: '6, 6' }).addTo(map);
    map.fitBounds([[d.tLat, d.tLng], [d.pLat, d.pLng]], { padding: [36, 36], maxZoom: 15, animate: false });
  </script>
</body>
</html>`;
}

export function RequestDistanceMap({ item }: { item: TeacherDemoRequest }) {
  const tLat = item.teacherCoords?.latitude;
  const tLng = item.teacherCoords?.longitude;
  const pLat = item.requirementCoords?.latitude;
  const pLng = item.requirementCoords?.longitude;

  if (
    typeof tLat !== 'number'
    || typeof tLng !== 'number'
    || typeof pLat !== 'number'
    || typeof pLng !== 'number'
  ) {
    return null;
  }

  const html = buildDistanceMapHtml({
    tLat,
    tLng,
    pLat,
    pLng,
    requesterType: item.requesterType || 'Parent',
  });

  return (
    <View style={styles.wrap}>
      {Platform.OS === 'web'
        ? (
            <View style={styles.fallback}>
              <Text style={styles.fallbackText}>
                {`${item.requirement?.locality || 'Nearby'} · ${formatDistance(item.distanceKm)} away`}
              </Text>
            </View>
          )
        : (
            <View pointerEvents="none" style={styles.webviewWrap}>
              <WebView source={{ html }} style={styles.webview} javaScriptEnabled domStorageEnabled />
            </View>
          )}
      {item.distanceKm != null
        ? (
            <View style={styles.distPill}>
              <Text style={styles.distText}>{`${formatDistance(item.distanceKm)} away`}</Text>
            </View>
          )
        : null}
      <View style={styles.legendPill}>
        <Text style={styles.legendText}>You ● ⋯ ● Requester</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 165,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F1F5F9',
    position: 'relative',
  },
  webviewWrap: { flex: 1 },
  webview: { flex: 1, backgroundColor: '#F1F5F9' },
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fallbackText: { color: '#64748B', fontSize: 12.5, fontWeight: '600' },
  distPill: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: '#0F172A',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  distText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  legendPill: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  legendText: { color: '#334155', fontSize: 10.5, fontWeight: '700' },
});
