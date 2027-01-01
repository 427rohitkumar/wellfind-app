import type { ParentPopulationPin, TeacherAreaOverview } from '../onboarding/api';
import * as React from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { WebView } from 'react-native-webview';
import { OSM_TILE_URL } from '@/components/wf/leaflet-map-shell';
import { UNVERIFY_TICK_ICON, useInlinedAssetUri, useInlinedDefaultTeacherAvatar, VERIFY_TICK_ICON } from '../teacher-avatar';
import { NearbyStudentsSheet, NearbyTeachersSheet } from './nearby-students-sheet';
import { ParentDotDetailModal } from './parent-dot-detail-modal';

function RefreshIcon({ color = '#0F766E' }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M21 12a9 9 0 1 1-2.64-6.36" />
      <Path d="M21 3v6h-6" />
    </Svg>
  );
}

function ParentsGroupIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="#7C3AED">
      <Circle cx="9" cy="8" r="3.2" />
      <Path d="M3 19c0-3.2 2.7-5.2 6-5.2s6 2 6 5.2H3z" />
      <Circle cx="16.5" cy="9" r="2.4" opacity={0.75} />
      <Path d="M15.5 14.3c2.5.4 4.5 2 4.5 4.7h-4.2c-.1-1.8-.8-3.4-2-4.4.5-.2 1.1-.3 1.7-.3z" opacity={0.75} />
    </Svg>
  );
}

function GraduationCapIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="#2563EB">
      <Path d="M12 3L1 9l11 6 9-4.91V17h2V9L12 3z" />
      <Path d="M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82z" opacity={0.85} />
    </Svg>
  );
}

function DemandTrendIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 17l6-6 4 4 8-8"
        stroke={color}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M15 7h6v6"
        stroke={color}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const AREA_MAP_CSS = `
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #F1F5F9; touch-action: none; }
    .me-pin-wrap { position: relative; width: 42px; height: 48px; }
    .me-pin-drop {
      width: 40px; height: 40px; border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg); background: #0D9488;
      box-shadow: 0 3px 10px rgba(15, 23, 42, 0.32);
      display: flex; align-items: center; justify-content: center;
    }
    .me-pin-inner {
      width: 30px; height: 30px; border-radius: 999px; transform: rotate(45deg);
      background: #0F172A; border: 1.5px solid #FFFFFF; color: #FFFFFF; overflow: hidden;
      display: flex; align-items: center; justify-content: center;
    }
    .me-tick {
      position: absolute; right: -4px; top: -4px; width: 18px; height: 18px;
      border-radius: 999px; padding: 2px; object-fit: contain;
      box-shadow: 0 2px 5px rgba(15, 23, 42, 0.35); z-index: 5;
    }
    .p-dot-hit {
      width: 22px; height: 22px; display: flex; align-items: center; justify-content: center;
      cursor: pointer; background: transparent;
    }
    .p-dot {
      width: 11px; height: 11px; border-radius: 999px;
      box-shadow: 0 1px 4px rgba(15, 23, 42, 0.35);
    }
    .t-dot {
      width: 20px; height: 20px; border-radius: 999px;
      background: #2563EB; color: #FFFFFF;
      font-family: sans-serif; font-size: 9px; font-weight: 800;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 2px 6px rgba(37, 99, 235, 0.35);
    }
`;

function buildAreaMapHtml(opts: {
  data: TeacherAreaOverview;
  initials: string;
  avatarSrc: string;
  tickSrc: string;
  isKycVerified: boolean;
}) {
  const payload = JSON.stringify({
    lat: opts.data.center.latitude,
    lng: opts.data.center.longitude,
    radiusMeters: Math.max(150, Math.round((opts.data.center.radiusKm / 1.4) * 1000)),
    initials: opts.initials,
    avatarSrc: opts.avatarSrc,
    tickSrc: opts.tickSrc,
    isKycVerified: opts.isKycVerified,
    parentPins: opts.data.parentPins,
    teacherPins: opts.data.teacherPins,
  });

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>${AREA_MAP_CSS}</style>
</head>
<body>
  <div id="map"></div>
  <script>
    const d = ${payload};
    const map = L.map('map', {
      zoomControl: false, attributionControl: false
    }).setView([d.lat, d.lng], 14);
    L.tileLayer('${OSM_TILE_URL}', { maxZoom: 19 }).addTo(map);
    const circle = L.circle([d.lat, d.lng], {
      radius: d.radiusMeters, color: '#00B894', weight: 1.8, dashArray: '5, 5',
      fillColor: '#00B894', fillOpacity: 0.14
    }).addTo(map);
    map.fitBounds(circle.getBounds(), { padding: [18, 18], animate: false });
    const safeMeSrc = /^data:|^https?:|^file:|^content:/i.test(d.avatarSrc || '') ? d.avatarSrc : '';
    const meInner = safeMeSrc
      ? '<img src="' + safeMeSrc + '" alt="" style="width:100%;height:100%;object-fit:cover;" onerror="this.style.display=&#39;none&#39;;if(this.nextElementSibling)this.nextElementSibling.style.display=&#39;flex&#39;;" /><div style="display:none;width:100%;height:100%;align-items:center;justify-content:center;background:#0F172A;color:#35D0BA;font-family:sans-serif;font-size:12px;font-weight:800;">' + (d.initials || 'T') + '</div>'
      : '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#0F172A;color:#35D0BA;font-family:sans-serif;font-size:12px;font-weight:800;">' + (d.initials || 'T') + '</div>';
    const tickBg = d.isKycVerified ? '#FFFFFF' : '#334155';
    const meTick = d.tickSrc ? '<img class="me-tick" alt="" style="background:' + tickBg + ';" src="' + d.tickSrc + '" onerror="this.style.display=&#39;none&#39;;" />' : '';
    const meIcon = L.divIcon({
      className: '',
      html: '<div class="me-pin-wrap"><div class="me-pin-drop"><div class="me-pin-inner">' + meInner + '</div></div>' + meTick + '</div>',
      iconSize: [42, 48],
      iconAnchor: [21, 46]
    });
    L.marker([d.lat, d.lng], { icon: meIcon, zIndexOffset: 800 }).addTo(map);
    const dotColors = { green: '#16A34A', orange: '#F97316', red: '#DC2626' };
    d.parentPins.forEach(function(p, idx) {
      const c = dotColors[p.dotColor] || '#16A34A';
      let pLat = p.latitude;
      let pLng = p.longitude;
      if (Math.abs(pLat - d.lat) < 0.0016 && Math.abs(pLng - d.lng) < 0.0016) {
        const angle = (idx * 2.1) + 0.6;
        pLat += Math.sin(angle) * 0.0016;
        pLng += Math.cos(angle) * 0.0016;
      }
      const icon = L.divIcon({ className: '', html: '<div class="p-dot-hit"><div class="p-dot" style="background:' + c + '"></div></div>', iconSize: [22, 22], iconAnchor: [11, 11] });
      const marker = L.marker([pLat, pLng], { icon, zIndexOffset: 1100 }).addTo(map);
      marker.on('click', function() {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'selectParent', id: p.id }));
        }
      });
    });
    d.teacherPins.forEach(function(t) {
      const icon = L.divIcon({ className: '', html: '<div class="t-dot">T</div>', iconSize: [20, 20], iconAnchor: [10, 10] });
      L.marker([t.latitude, t.longitude], { icon }).addTo(map);
    });
  </script>
</body>
</html>`;
}

export function DemandMetricCards({ overview }: { overview: TeacherAreaOverview }) {
  const demandColor = overview.demandLevel === 'High'
    ? '#059669'
    : overview.demandLevel === 'Medium'
      ? '#0D9488'
      : '#D97706';

  return (
    <View style={styles.metricsRow}>
      <View style={styles.metricCard}>
        <View style={styles.metricTop}>
          <ParentsGroupIcon />
          <Text style={styles.metricNum}>{overview.activeParentsCount}</Text>
        </View>
        <Text style={styles.metricTitle} numberOfLines={1}>Students</Text>
        <Text style={styles.metricSub} numberOfLines={1}>In your area</Text>
      </View>

      <View style={styles.metricCard}>
        <View style={styles.metricTop}>
          <GraduationCapIcon />
          <Text style={styles.metricNum}>{overview.nearbyTeachersCount}</Text>
        </View>
        <Text style={styles.metricTitle} numberOfLines={1}>Teachers</Text>
        <Text style={styles.metricSub} numberOfLines={1}>In your area</Text>
      </View>

      <View style={styles.metricCard}>
        <View style={styles.metricTop}>
          <DemandTrendIcon color={demandColor} />
          <Text style={[styles.metricNum, { color: demandColor, fontSize: 15 }]}>
            {overview.demandLevel}
          </Text>
        </View>
        <Text style={styles.metricTitle} numberOfLines={1}>Demand</Text>
        <Text style={styles.metricSub} numberOfLines={1}>This week</Text>
      </View>
    </View>
  );
}

function DotLegendRow() {
  return (
    <View style={styles.dotLegendRow}>
      <View style={styles.legendItem}>
        <View style={[styles.legendDot, { backgroundColor: '#16A34A' }]} />
        <Text style={styles.legendTxt}>Free</Text>
      </View>
      <View style={styles.legendItem}>
        <View style={[styles.legendDot, { backgroundColor: '#F97316' }]} />
        <Text style={styles.legendTxt}>Unmatched</Text>
      </View>
      <View style={styles.legendItem}>
        <View style={[styles.legendDot, { backgroundColor: '#DC2626' }]} />
        <Text style={styles.legendTxt}>Assigned</Text>
      </View>
      <Text style={styles.legendHint}>Tap dot for details</Text>
    </View>
  );
}

function computeTeacherInitials(teacherName: string) {
  const parts = teacherName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2)
    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
  return parts[0]?.charAt(0).toUpperCase() || 'T';
}

function MapCountPills({
  overview,
  fullWidth,
  onPressStudents,
  onPressTeachers,
}: {
  overview: TeacherAreaOverview;
  fullWidth: boolean;
  onPressStudents: () => void;
  onPressTeachers: () => void;
}) {
  return (
    <View style={[styles.pillRow, fullWidth && styles.fullWidthPad]}>
      <Pressable style={[styles.countPill, { backgroundColor: '#F3E8FF' }]} onPress={onPressStudents}>
        <ParentsGroupIcon />
        <Text style={[styles.countPillText, { color: '#6D28D9' }]}>
          {overview.activeParentsCount}
          {' '}
          Students (Active)
        </Text>
      </Pressable>
      <Pressable style={[styles.countPill, { backgroundColor: '#DBEAFE' }]} onPress={onPressTeachers}>
        <GraduationCapIcon />
        <Text style={[styles.countPillText, { color: '#1D4ED8' }]}>
          {overview.nearbyTeachersCount}
          {' '}
          Teachers Nearby
        </Text>
      </Pressable>
    </View>
  );
}

function AreaHeaderBar({ locality, radiusKm, edgeToEdge }: { locality: string; radiusKm: number; edgeToEdge: boolean }) {
  return (
    <View style={[styles.cardHeader, edgeToEdge && styles.fullWidthPad]}>
      <Text style={styles.cardTitle}>Your Area Overview</Text>
      <View style={styles.areaPill}>
        <View style={styles.areaDot} />
        <Text style={styles.areaPillText} numberOfLines={1}>
          {`${locality} (${radiusKm} km)`}
        </Text>
      </View>
    </View>
  );
}

function parseSelectedParentPin(rawData: string, pins: ParentPopulationPin[]): ParentPopulationPin | null {
  try {
    const msg = JSON.parse(rawData) as { type?: string; id?: number };
    if (msg.type === 'selectParent' && typeof msg.id === 'number')
      return pins.find(p => p.id === msg.id) ?? null;
  }
  catch {
    // ignore malformed message
  }
  return null;
}

type MapPinFilter = 'all' | 'vacant' | 'match' | 'sent';
const PIN_FILTERS: Array<{ key: MapPinFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'vacant', label: 'Vacant Only' },
  { key: 'match', label: 'My Match' },
  { key: 'sent', label: 'Sent' },
];

function csvList(raw?: string | null): string[] {
  return String(raw ?? '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
}

function pinMatchesTeacher(pin: ParentPopulationPin, classes?: string | null, subjects?: string | null): boolean {
  const tClasses = csvList(classes);
  const tSubjs = csvList(subjects);
  const pClass = String(pin.studentClass ?? '').toLowerCase().trim();
  const pSubjs = csvList(pin.subjects);
  const classOk = tClasses.length === 0 || !pClass || tClasses.some(c => c === pClass || c.includes('all'));
  const subjOk = tSubjs.length === 0 || pSubjs.length === 0 || tSubjs.some(ts => ts.includes('all') || pSubjs.some(ps => ts.includes(ps) || ps.includes(ts)));
  return classOk && subjOk;
}

function PinFilterBar({ value, onChange }: { value: MapPinFilter; onChange: (v: MapPinFilter) => void }) {
  return (
    <View style={styles.filterChipBar}>
      {PIN_FILTERS.map((f) => {
        const active = value === f.key;
        return (
          <Pressable key={f.key} style={[styles.fChip, active && styles.fChipActive]} onPress={() => onChange(f.key)}>
            <Text style={[styles.fChipText, active && styles.fChipTextActive]}>{f.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function filterParentPins(opts: { pins: ParentPopulationPin[]; filter: MapPinFilter; classes?: string | null; subjects?: string | null }) {
  if (opts.filter === 'vacant')
    return opts.pins.filter(p => p.dotColor !== 'red');
  if (opts.filter === 'match')
    return opts.pins.filter(p => p.dotColor !== 'red' && pinMatchesTeacher(p, opts.classes, opts.subjects));
  if (opts.filter === 'sent')
    return opts.pins.filter(p => p.existingRequest?.initiatedBy === 'teacher');
  return opts.pins;
}

export function AreaMapCard({
  overview,
  teacherName,
  teacherGender,
  teacherClasses,
  teacherSubjects,
  isKycVerified = false,
  avatarUrl,
  mapHeight = 190,
  unverifiedBanner = false,
  fullWidth = false,
  fullScreenMap = false,
  onMapTouchChange,
  onRequestSent,
  onRefresh,
  refreshing = false,
}: {
  overview: TeacherAreaOverview;
  teacherName: string;
  teacherGender?: string | null;
  teacherClasses?: string | null;
  teacherSubjects?: string | null;
  isKycVerified?: boolean;
  avatarUrl?: string | null;
  mapHeight?: number;
  unverifiedBanner?: boolean;
  fullWidth?: boolean;
  fullScreenMap?: boolean;
  onMapTouchChange?: (touching: boolean) => void;
  onRequestSent?: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const [selectedPin, setSelectedPin] = React.useState<ParentPopulationPin | null>(null);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [teachersSheetOpen, setTeachersSheetOpen] = React.useState(false);
  const [pinFilter, setPinFilter] = React.useState<MapPinFilter>('all');
  const defaultAvatarSrc = useInlinedDefaultTeacherAvatar(teacherGender);
  const tickSrc = useInlinedAssetUri(isKycVerified ? VERIFY_TICK_ICON : UNVERIFY_TICK_ICON);
  const avatarSrc = avatarUrl || defaultAvatarSrc;
  const initials = React.useMemo(() => computeTeacherInitials(teacherName), [teacherName]);
  const filteredPins = React.useMemo(() => filterParentPins({ pins: overview.parentPins ?? [], filter: pinFilter, classes: teacherClasses, subjects: teacherSubjects }), [overview.parentPins, pinFilter, teacherClasses, teacherSubjects]);
  const filteredOverview = React.useMemo(() => ({ ...overview, parentPins: filteredPins }), [overview, filteredPins]);
  const html = React.useMemo(() => buildAreaMapHtml({ data: filteredOverview, initials, avatarSrc, tickSrc, isKycVerified }), [filteredOverview, initials, avatarSrc, tickSrc, isKycVerified]);
  const edgeToEdge = fullWidth || fullScreenMap;

  return (
    <View style={fullScreenMap ? styles.fullScreenWrap : fullWidth ? styles.fullWidthWrap : styles.overviewCard}>
      {!fullScreenMap ? <AreaHeaderBar locality={overview.center.locality} radiusKm={overview.center.radiusKm} edgeToEdge={edgeToEdge} /> : null}
      <PinFilterBar value={pinFilter} onChange={setPinFilter} />
      <View style={[fullScreenMap ? styles.mapBoxFlex : fullWidth ? styles.mapBoxFull : styles.mapBox, !fullScreenMap && { height: mapHeight }]}>
        {Platform.OS === 'web'
          ? (
              <View style={styles.webMapFallback}>
                <Text style={styles.webMapText}>
                  {overview.center.locality}
                  {' · '}
                  {overview.activeParentsCount}
                  {' parents · '}
                  {overview.nearbyTeachersCount}
                  {' teachers'}
                </Text>
              </View>
            )
          : (
              <View
                style={styles.webviewWrap}
                onTouchStart={() => onMapTouchChange?.(true)}
                onTouchEnd={() => onMapTouchChange?.(false)}
                onTouchCancel={() => onMapTouchChange?.(false)}
              >
                <WebView
                  source={{ html }}
                  style={styles.webview}
                  javaScriptEnabled
                  domStorageEnabled
                  nestedScrollEnabled
                  onMessage={(e) => {
                    const found = parseSelectedParentPin(e.nativeEvent.data, filteredPins);
                    if (found)
                      setSelectedPin(found);
                  }}
                />
              </View>
            )}
        {onRefresh
          ? (
              <Pressable
                style={styles.mapRefreshBtn}
                onPress={onRefresh}
                disabled={refreshing}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Refresh map"
              >
                {refreshing ? <ActivityIndicator size="small" color="#0F766E" /> : <RefreshIcon />}
              </Pressable>
            )
          : null}
        {unverifiedBanner
          ? (
              <View style={styles.unverifiedOverlay}>
                <Text style={styles.unverifiedOverlayText}>
                  You are not verified — Complete verification to go live
                </Text>
              </View>
            )
          : null}
      </View>

      <View style={fullScreenMap ? styles.fullScreenFooter : undefined}>
        <View style={!fullScreenMap && edgeToEdge ? styles.fullWidthPad : undefined}>
          <DotLegendRow />
        </View>
        <MapCountPills
          overview={overview}
          fullWidth={!fullScreenMap && edgeToEdge}
          onPressStudents={() => setSheetOpen(true)}
          onPressTeachers={() => setTeachersSheetOpen(true)}
        />
      </View>

      <NearbyStudentsSheet visible={sheetOpen} pins={filteredPins} onSelectPin={setSelectedPin} onClose={() => setSheetOpen(false)} />
      <NearbyTeachersSheet visible={teachersSheetOpen} teachers={overview.topNearbyTeachers} onClose={() => setTeachersSheetOpen(false)} />
      <ParentDotDetailModal pin={selectedPin} onClose={() => setSelectedPin(null)} onRequestSent={onRequestSent} />
    </View>
  );
}

export function AreaOverviewSection({
  overview,
}: {
  overview: TeacherAreaOverview;
}) {
  return (
    <View style={styles.wrapper}>
      <DemandMetricCards overview={overview} />
    </View>
  );
}

const styles = StyleSheet.create({
  filterChipBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  fChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  fChipActive: { backgroundColor: '#0D9488', borderColor: '#0D9488' },
  fChipText: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  fChipTextActive: { color: '#FFFFFF' },
  wrapper: { gap: 12, marginBottom: 12 },
  overviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  fullWidthWrap: {
    marginHorizontal: -16,
    gap: 10,
  },
  fullScreenWrap: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  fullWidthPad: {
    paddingHorizontal: 16,
  },
  mapBoxFull: {
    width: '100%',
    backgroundColor: '#F1F5F9',
    position: 'relative',
  },
  mapBoxFlex: {
    flex: 1,
    width: '100%',
    backgroundColor: '#F1F5F9',
    position: 'relative',
  },
  fullScreenFooter: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 8,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  areaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    maxWidth: 170,
  },
  areaDot: { width: 7, height: 7, borderRadius: 999, backgroundColor: '#0D9488' },
  areaPillText: { fontSize: 11, fontWeight: '700', color: '#0F172A' },
  mapBox: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F1F5F9',
    position: 'relative',
  },
  unverifiedOverlay: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
    backgroundColor: 'rgba(220, 38, 38, 0.92)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    alignItems: 'center',
  },
  unverifiedOverlayText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800', textAlign: 'center' },
  webviewWrap: { flex: 1 },
  webview: { flex: 1, backgroundColor: '#F1F5F9' },
  webMapFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  webMapText: { color: '#64748B', fontSize: 12, fontWeight: '600' },
  pillRow: { flexDirection: 'row', gap: 8 },
  countPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  countPillText: { fontSize: 11.5, fontWeight: '700' },
  metricsRow: { flexDirection: 'row', gap: 8 },
  metricCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 2,
  },
  metricTop: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 4 },
  metricNum: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  metricTitle: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  metricSub: { fontSize: 10, color: '#64748B' },
  topCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  topHeading: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  topAvatar: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topAvatarText: { color: '#1D4ED8', fontSize: 13, fontWeight: '800' },
  topInfo: { flex: 1 },
  topName: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  topSub: { fontSize: 11, color: '#64748B' },
  topDist: { fontSize: 11.5, fontWeight: '700', color: '#0D9488' },
  dotLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: 2,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 9, height: 9, borderRadius: 999 },
  legendTxt: { fontSize: 11, fontWeight: '700', color: '#334155' },
  legendHint: { marginLeft: 'auto', fontSize: 10.5, fontWeight: '600', color: '#64748B' },
  mapRefreshBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    zIndex: 10,
  },
});
