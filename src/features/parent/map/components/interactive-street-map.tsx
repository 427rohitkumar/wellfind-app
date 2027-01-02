import type { MapTeacherItem } from '../api';
import * as React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { OSM_TILE_URL } from '@/components/wf/leaflet-map-shell';

import { DEFAULT_PARENT_AVATAR, DEFAULT_STUDENT_AVATAR, isWebViewSafeUri, useInlinedAssetUri, VERIFY_TICK_ICON } from '@/features/teacher/teacher-avatar';

export type CenterPinRole = 'parent' | 'student';

const DEFAULT_PIN_ASSETS: Record<CenterPinRole, number> = {
  parent: DEFAULT_PARENT_AVATAR,
  student: DEFAULT_STUDENT_AVATAR,
};

const LEAFLET_CSS = `
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #E2E8F0; }
  .you-teardrop {
    position: relative;
    width: 36px;
    height: 44px;
    filter: drop-shadow(0 2px 5px rgba(10, 24, 46, 0.32));
  }
  .you-teardrop-img {
    position: absolute;
    top: 6px;
    left: 7px;
    width: 22px;
    height: 22px;
    border-radius: 11px;
    object-fit: cover;
  }
  .t-hit-wrap {
    width: 44px;
    height: 44px;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    cursor: pointer;
    pointer-events: auto;
    -webkit-tap-highlight-color: transparent;
  }
  .t-teardrop {
    position: relative;
    width: 26px;
    height: 32px;
    filter: drop-shadow(0 2px 4px rgba(15, 23, 42, 0.32));
    transition: transform 0.15s ease;
    pointer-events: auto;
  }
  .t-pin-photo {
    position: absolute;
    left: 6px;
    top: 4px;
    width: 14px;
    height: 14px;
    border-radius: 999px;
    object-fit: cover;
    background: #F8FAFC;
    pointer-events: none;
  }
  .t-teardrop.selected {
    transform: scale(1.18);
    filter: drop-shadow(0 3px 8px rgba(10, 24, 46, 0.5));
    z-index: 999;
  }
  .t-teardrop.selected::before {
    content: '';
    position: absolute;
    left: 50%;
    top: 40%;
    width: 34px;
    height: 34px;
    margin-left: -17px;
    margin-top: -17px;
    border-radius: 999px;
    background: rgba(13, 148, 136, 0.28);
    border: 2px solid rgba(13, 148, 136, 0.72);
    animation: wf-pin-pulse 1.5s ease-out infinite;
    pointer-events: none;
  }
  .t-dist-pill {
    position: absolute;
    left: 50%;
    bottom: 100%;
    transform: translate(-50%, -4px);
    background: #101D36;
    color: #35D0BA;
    font-family: -apple-system, BlinkMacSystemFont, sans-serif;
    font-size: 9.5px;
    font-weight: 800;
    line-height: 1;
    white-space: nowrap;
    padding: 3px 6px;
    border-radius: 999px;
    border: 1px solid rgba(53, 208, 186, 0.55);
    box-shadow: 0 2px 6px rgba(10, 24, 46, 0.4);
    pointer-events: none;
  }
  .t-verify-tick {
    position: absolute;
    right: -3px;
    top: -3px;
    width: 12px;
    height: 12px;
    border-radius: 999px;
    background: #FFFFFF;
    padding: 1px;
    box-shadow: 0 1px 4px rgba(15, 23, 42, 0.35);
    pointer-events: none;
  }
  @keyframes wf-pin-pulse {
    0% { transform: scale(0.75); opacity: 0.9; }
    100% { transform: scale(1.45); opacity: 0; }
  }
`;

const TEACHER_AVATAR_JS = `
    function teacherAvatarSvg(gender) {
      if (gender === 'female') {
        return '<circle cx="19" cy="17" r="10.5" fill="#F8FAFC"/>'
          + '<path d="M12 15.5c0-4 3-6.5 7-6.5s7 2.5 7 6.5v2.5h-14v-2.5z" fill="#334155"/>'
          + '<circle cx="19" cy="15.5" r="4.2" fill="#FDBA74"/>'
          + '<path d="M13 25c.8-3.2 3.1-4.5 6-4.5s5.2 1.3 6 4.5" fill="#DC2626"/>'
          + '<rect x="15.8" y="14.3" width="2.5" height="1.8" rx="0.5" stroke="#0F172A" stroke-width="0.9" fill="none"/>'
          + '<rect x="19.7" y="14.3" width="2.5" height="1.8" rx="0.5" stroke="#0F172A" stroke-width="0.9" fill="none"/>';
      }
      return '<circle cx="19" cy="17" r="10.5" fill="#F8FAFC"/>'
        + '<path d="M13.5 14c.4-3.2 2.5-5 5.5-5s5.1 1.8 5.5 5" fill="#1E293B"/>'
        + '<circle cx="19" cy="15.5" r="4.2" fill="#FDBA74"/>'
        + '<path d="M13 25c.8-3.2 3.1-4.5 6-4.5s5.2 1.3 6 4.5" fill="#2563EB"/>'
        + '<path d="M18.3 20.5l.7 3.2.7-3.2" fill="#EF4444"/>'
        + '<rect x="15.8" y="14.3" width="2.5" height="1.8" rx="0.5" stroke="#0F172A" stroke-width="0.9" fill="none"/>'
        + '<rect x="19.7" y="14.3" width="2.5" height="1.8" rx="0.5" stroke="#0F172A" stroke-width="0.9" fill="none"/>';
    }
    function formatPinDist(km) {
      if (typeof km !== 'number' || !isFinite(km)) return '';
      if (km < 1) return Math.round(km * 1000) + ' m';
      return km.toFixed(1) + ' km';
    }
    function teacherPinHtml(t, selectedId, verifyTickSrc) {
      const isSelected = selectedId === t.id;
      const cls = 't-teardrop' + (isSelected ? ' selected' : '');
      const distText = isSelected ? formatPinDist(t.distanceKm) : '';
      const distPill = distText ? '<span class="t-dist-pill">' + distText + '</span>' : '';
      const tickImg = t.qualificationVerified && verifyTickSrc
        ? '<img class="t-verify-tick" src="' + verifyTickSrc + '" />'
        : '';
      const safePhoto = typeof t.avatar === 'string' && /^https?:|^data:/i.test(t.avatar) ? t.avatar : '';
      const photoEl = safePhoto
        ? '<img class="t-pin-photo" alt="" src="' + safePhoto + '" onerror="this.style.display=&#39;none&#39;;" />'
        : '';
      return '<div class="t-hit-wrap" onclick="window.__wfSelectTeacher(' + JSON.stringify(t.id) + ')">'
        + '<div class="' + cls + '">'
        + distPill
        + tickImg
        + '<svg width="26" height="32" viewBox="0 0 38 46" fill="none">'
        + '<path d="M19 1.5C9.9 1.5 2.5 8.8 2.5 17.8C2.5 29.4 19 44.5 19 44.5C19 44.5 35.5 29.4 35.5 17.8C35.5 8.8 28.1 1.5 19 1.5Z" fill="' + t.color + '" stroke="#FFFFFF" stroke-width="2"/>'
        + teacherAvatarSvg(t.gender)
        + '<circle cx="29.5" cy="24.5" r="5.5" fill="#FFFFFF" stroke="' + t.color + '" stroke-width="1.3"/>'
        + '<path d="M27 23h2.2v3.2H27V23zm2.8 0H32v3.2h-2.2V23z" fill="' + t.color + '"/>'
        + '</svg>'
        + photoEl
        + '</div></div>';
    }
    function resolveMarkerCoords(t, idx, cLat, cLng) {
      if (Math.abs(t.lat - cLat) < 0.0004 && Math.abs(t.lng - cLng) < 0.0004) {
        const angle = (idx * 137.5 * Math.PI) / 180;
        return [cLat + Math.sin(angle) * 0.00045, cLng + Math.cos(angle) * 0.00045];
      }
      return [t.lat, t.lng];
    }
`;

function buildLeafletHtml(input: {
  center: { latitude: number; longitude: number };
  radiusKm: number;
  teachers: MapTeacherItem[];
  selectedId: number | null;
  routeCoords?: Array<[number, number]>;
  centerAvatarSrc: string;
  verifyTickSrc: string;
}) {
  const payload = JSON.stringify({
    lat: input.center.latitude,
    lng: input.center.longitude,
    // Convert road/gali distance (km) to straight-line circle radius (~1.4x urban detour factor)
    radiusMeters: Math.round((input.radiusKm / 1.4) * 1000),
    selectedId: input.selectedId,
    routeCoords: input.routeCoords ?? [],
    centerAvatarSrc: input.centerAvatarSrc,
    verifyTickSrc: input.verifyTickSrc,
    teachers: input.teachers.map(t => ({
      id: t.id,
      name: t.name,
      gender: t.gender ?? 'male',
      avatar: isWebViewSafeUri(t.avatar) ? t.avatar : '',
      lat: t.latitude,
      lng: t.longitude,
      color: t.availabilityColor === 'green' ? '#16A34A' : t.availabilityColor === 'yellow' ? '#EAB308' : '#DC2626',
      isExactMatch: t.isExactMatch,
      qualificationVerified: Boolean(t.qualificationVerified),
      distanceKm: t.distanceKm,
    })),
  });

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>${LEAFLET_CSS}</style>
</head>
<body>
  <div id="map"></div>
  <script>
    const data = ${payload};
    const PATNA_BOUNDS = L.latLngBounds([25.44, 84.92], [25.74, 85.34]);
    const map = L.map('map', {
      zoomControl: false,
      attributionControl: false,
      minZoom: 12,
      maxZoom: 19,
      maxBounds: PATNA_BOUNDS,
      maxBoundsViscosity: 1.0
    }).setView([data.lat, data.lng], 14);
    L.tileLayer('${OSM_TILE_URL}', { maxZoom: 19, bounds: PATNA_BOUNDS }).addTo(map);

    const circle = L.circle([data.lat, data.lng], {
      radius: data.radiusMeters,
      color: '#0D9488',
      weight: 2,
      fillColor: '#35D0BA',
      fillOpacity: 0.14
    }).addTo(map);

    map.fitBounds(circle.getBounds(), { padding: [18, 18] });

    if (Array.isArray(data.routeCoords) && data.routeCoords.length > 1) {
      L.polyline(data.routeCoords, {
        color: '#0D9488',
        weight: 4,
        opacity: 0.88,
        dashArray: '8, 6'
      }).addTo(map);
    }

    const fallbackAvatarSvg = '<div class="you-teardrop-img" style="display:flex;align-items:center;justify-content:center;background:#0F172A;">'
      + '<svg width="20" height="20" viewBox="0 0 24 24" fill="none">'
      + '<circle cx="12" cy="8.5" r="4" fill="#FFFFFF"/>'
      + '<path d="M5 20c0-3.8 3.2-6.5 7-6.5s7 2.7 7 6.5" fill="#35D0BA"/>'
      + '</svg></div>';
    const centerPinInner = data.centerAvatarSrc
      ? '<img class="you-teardrop-img" alt="" src="' + data.centerAvatarSrc + '" onerror="this.style.display=&#39;none&#39;;if(this.nextElementSibling)this.nextElementSibling.style.display=&#39;flex&#39;;" />'
        + '<div class="you-teardrop-img" style="display:none;align-items:center;justify-content:center;background:#0F172A;">'
        + '<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8.5" r="4" fill="#FFFFFF"/><path d="M5 20c0-3.8 3.2-6.5 7-6.5s7 2.7 7 6.5" fill="#35D0BA"/></svg></div>'
      : fallbackAvatarSvg;
    const pinHtml = '<div class="you-teardrop">'
      + '<svg width="36" height="44" viewBox="0 0 44 54" fill="none">'
      + '<path d="M22 2C11.5 2 3 10.4 3 20.8C3 34.4 22 52 22 52C22 52 41 34.4 41 20.8C41 10.4 32.5 2 22 2Z" fill="#35D0BA" />'
      + '</svg>'
      + centerPinInner
      + '</div>';
    const youIcon = L.divIcon({ className: '', html: pinHtml, iconSize: [36, 44], iconAnchor: [18, 44] });
    L.marker([data.lat, data.lng], { icon: youIcon, zIndexOffset: 1000 }).addTo(map);

    ${TEACHER_AVATAR_JS}
    let __wfLastPickAt = 0;
    window.__wfSelectTeacher = function(id) {
      const now = Date.now();
      if (now - __wfLastPickAt < 250) return;
      __wfLastPickAt = now;
      const msg = JSON.stringify({ type: 'selectTeacher', id: id });
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(msg);
      } else if (window.parent) {
        window.parent.postMessage(msg, '*');
      }
    };
    data.teachers.forEach(function(t, idx) {
      const coords = resolveMarkerCoords(t, idx, data.lat, data.lng);
      const icon = L.divIcon({
        className: '',
        html: teacherPinHtml(t, data.selectedId, data.verifyTickSrc),
        iconSize: [44, 44],
        iconAnchor: [22, 44]
      });
      const marker = L.marker(coords, { icon, zIndexOffset: data.selectedId === t.id ? 2000 : 500 }).addTo(map);
      marker.on('click', function() {
        window.__wfSelectTeacher(t.id);
      });
    });
  </script>
</body>
</html>`;
}

export function InteractiveStreetMap({
  center,
  radiusKm,
  teachers,
  selectedId,
  routeCoords,
  centerPinRole = 'parent',
  centerAvatarUri,
  fullBleed = false,
  onSelect,
}: {
  center: { latitude: number; longitude: number };
  radiusKm: number;
  teachers: MapTeacherItem[];
  selectedId: number | null;
  routeCoords?: Array<[number, number]>;
  centerPinRole?: CenterPinRole;
  centerAvatarUri?: string | null;
  fullBleed?: boolean;
  onSelect: (teacher: MapTeacherItem) => void;
}) {
  const inlinedDefaultUri = useInlinedAssetUri(DEFAULT_PIN_ASSETS[centerPinRole]);
  const safeCustomUri = isWebViewSafeUri(centerAvatarUri) ? centerAvatarUri! : '';
  const centerAvatarSrc = safeCustomUri || inlinedDefaultUri || '';
  const verifyTickSrc = useInlinedAssetUri(VERIFY_TICK_ICON);

  const html = React.useMemo(
    () => buildLeafletHtml({ center, radiusKm, teachers, selectedId, routeCoords, centerAvatarSrc, verifyTickSrc }),
    [center, radiusKm, teachers, selectedId, routeCoords, centerAvatarSrc, verifyTickSrc],
  );

  const handlePayload = React.useCallback((raw: string) => {
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.type === 'selectTeacher') {
        const found = teachers.find(t => String(t.id) === String(parsed.id));
        if (found)
          onSelect(found);
      }
    }
    catch {
      // ignore malformed messages
    }
  }, [teachers, onSelect]);

  React.useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined')
      return undefined;
    const onMsg = (e: MessageEvent) => {
      if (typeof e.data === 'string')
        handlePayload(e.data);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [handlePayload]);

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.mapWrap, fullBleed && styles.mapWrapFull]}>
        <iframe
          title="Teacher Map"
          srcDoc={html}
          style={{ width: '100%', height: '100%', border: 'none', borderRadius: fullBleed ? 0 : 14 }}
        />
      </View>
    );
  }

  return (
    <View style={[styles.mapWrap, fullBleed && styles.mapWrapFull]}>
      <WebView
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://wellfindacademic.com' }}
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
        nestedScrollEnabled
        onMessage={e => handlePayload(e.nativeEvent.data)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  mapWrap: {
    width: '100%',
    height: 310,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#E2E8F0',
  },
  mapWrapFull: {
    flex: 1,
    height: '100%',
    borderRadius: 0,
  },
  webview: { flex: 1, backgroundColor: 'transparent' },
});
