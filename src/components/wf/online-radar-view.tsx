import * as React from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

export type DiscoveryMode = 'offline' | 'online';

export type RadarPeerItem = {
  id: number;
  label: string;
  sublabel?: string;
  matchPercent: number;
  color: string;
  isExact?: boolean;
};

export function DiscoveryModeToggle({
  mode,
  onChange,
}: {
  mode: DiscoveryMode;
  onChange: (next: DiscoveryMode) => void;
}) {
  return (
    <View style={styles.toggleTrack}>
      <Pressable
        style={[styles.toggleBtn, mode === 'offline' && styles.toggleBtnActive]}
        onPress={() => onChange('offline')}
        accessibilityRole="button"
        accessibilityLabel="Nearby Map"
      >
        <Text style={[styles.toggleText, mode === 'offline' && styles.toggleTextActive]}>
          Nearby Map
        </Text>
      </Pressable>
      <Pressable
        style={[styles.toggleBtn, mode === 'online' && styles.toggleBtnActive]}
        onPress={() => onChange('online')}
        accessibilityRole="button"
        accessibilityLabel="Online Radar"
      >
        <Text style={[styles.toggleText, mode === 'online' && styles.toggleTextActive]}>
          Online Radar
        </Text>
      </Pressable>
    </View>
  );
}

function initialsFrom(name: string): string {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2)
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return parts[0]?.slice(0, 2).toUpperCase() || 'WF';
}

function ringFractionForScore(matchPercent: number): number {
  if (matchPercent >= 90)
    return 0.34;
  if (matchPercent >= 70)
    return 0.62;
  return 0.88;
}

export function OnlineRadarView({
  items,
  centerName,
  centerAvatarUri,
  selectedId,
  emptyTitle = 'No Online Matches Yet',
  emptySubtitle = 'Switch to Nearby Map or check back as online learners & tutors join.',
  onSelect,
}: {
  items: RadarPeerItem[];
  centerName: string;
  centerAvatarUri?: string | null;
  selectedId?: number | null;
  emptyTitle?: string;
  emptySubtitle?: string;
  onSelect: (id: number) => void;
}) {
  const { width } = useWindowDimensions();
  const size = Math.min(width - 36, 336);
  const half = size / 2;
  const maxRadius = half - 22;

  const innerR = Math.round(maxRadius * 0.42);
  const midR = Math.round(maxRadius * 0.72);
  const outerR = Math.round(maxRadius * 0.98);

  const plotted = React.useMemo(() => {
    const groups: Record<'inner' | 'mid' | 'outer', RadarPeerItem[]> = {
      inner: [],
      mid: [],
      outer: [],
    };
    for (const item of items) {
      if (item.matchPercent >= 90)
        groups.inner.push(item);
      else if (item.matchPercent >= 70)
        groups.mid.push(item);
      else
        groups.outer.push(item);
    }

    const place = (list: RadarPeerItem[], phase: number) =>
      list.map((item, idx) => {
        const angle = phase + (idx / Math.max(1, list.length)) * Math.PI * 2;
        const r = maxRadius * ringFractionForScore(item.matchPercent);
        return {
          ...item,
          x: half + Math.cos(angle) * r,
          y: half + Math.sin(angle) * r,
        };
      });

    return [
      ...place(groups.inner, -Math.PI / 2),
      ...place(groups.mid, -Math.PI / 3),
      ...place(groups.outer, Math.PI / 6),
    ];
  }, [items, half, maxRadius]);

  const hasRemoteAvatar = Boolean(centerAvatarUri && /^https?:|^file:|^content:|^data:/i.test(centerAvatarUri));

  return (
    <View style={styles.root}>
      <View style={[styles.radarStage, { width: size, height: size }]}>
        {/* Outer Ring (<70%) */}
        <View
          style={[
            styles.ring,
            {
              width: outerR * 2,
              height: outerR * 2,
              borderRadius: outerR,
              left: half - outerR,
              top: half - outerR,
              backgroundColor: 'rgba(51, 138, 132, 0.04)',
              borderColor: 'rgba(51, 138, 132, 0.22)',
            },
          ]}
        />
        {/* Middle Ring (70-89%) */}
        <View
          style={[
            styles.ring,
            {
              width: midR * 2,
              height: midR * 2,
              borderRadius: midR,
              left: half - midR,
              top: half - midR,
              backgroundColor: 'rgba(51, 138, 132, 0.07)',
              borderColor: 'rgba(51, 138, 132, 0.34)',
            },
          ]}
        />
        {/* Inner Ring (90%+) */}
        <View
          style={[
            styles.ring,
            {
              width: innerR * 2,
              height: innerR * 2,
              borderRadius: innerR,
              left: half - innerR,
              top: half - innerR,
              backgroundColor: 'rgba(51, 138, 132, 0.12)',
              borderColor: 'rgba(51, 138, 132, 0.5)',
            },
          ]}
        />

        {/* Ring Score Labels */}
        <Text style={[styles.ringLabel, { top: half - innerR + 4, left: half - 18 }]}>90%+</Text>
        <Text style={[styles.ringLabel, { top: half - midR + 4, left: half - 22 }]}>70–89%</Text>
        <Text style={[styles.ringLabel, { top: half - outerR + 4, left: half - 16 }]}>Peers</Text>

        {/* Center User Avatar */}
        <View style={[styles.centerWrap, { left: half - 27, top: half - 27 }]}>
          {hasRemoteAvatar
            ? <Image source={{ uri: centerAvatarUri! }} style={styles.centerAvatar} />
            : (
                <View style={styles.centerFallback}>
                  <Text style={styles.centerInitials}>{initialsFrom(centerName)}</Text>
                </View>
              )}
        </View>

        {/* Peer Dots */}
        {plotted.map((p) => {
          const isSelected = selectedId === p.id;
          return (
            <Pressable
              key={p.id}
              onPress={() => onSelect(p.id)}
              hitSlop={8}
              style={({ pressed }) => [
                styles.peerDot,
                {
                  left: p.x - (isSelected ? 19 : 16),
                  top: p.y - (isSelected ? 19 : 16),
                  width: isSelected ? 38 : 32,
                  height: isSelected ? 38 : 32,
                  borderRadius: isSelected ? 19 : 16,
                  backgroundColor: p.color,
                  borderColor: isSelected ? '#0F172A' : '#FFFFFF',
                  borderWidth: isSelected ? 2.5 : 2,
                },
                pressed && { transform: [{ scale: 1.08 }] },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${p.label}, ${p.matchPercent}% match`}
            >
              <Text style={styles.peerPct}>{`${p.matchPercent}`}</Text>
            </Pressable>
          );
        })}
      </View>

      {items.length === 0
        ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>{emptyTitle}</Text>
              <Text style={styles.emptySub}>{emptySubtitle}</Text>
            </View>
          )
        : (
            <View style={styles.legendRow}>
              <Text style={styles.legendText}>Tap any match dot to preview &amp; send demo request</Text>
              <View style={styles.legendSwatches}>
                <Text style={[styles.swatch, { color: '#0F766E' }]}>● 90%+ Inner</Text>
                <Text style={[styles.swatch, { color: '#0284C7' }]}>● 70–89% Mid</Text>
                <Text style={[styles.swatch, { color: '#64748B' }]}>● Outer</Text>
              </View>
            </View>
          )}
    </View>
  );
}

const styles = StyleSheet.create({
  toggleTrack: {
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.08)',
    borderRadius: 999,
    padding: 3,
    gap: 3,
    alignSelf: 'center',
  },
  toggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  toggleBtnActive: {
    backgroundColor: '#338A84',
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  toggleTextActive: {
    color: '#FFFFFF',
  },
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    paddingVertical: 14,
    gap: 12,
  },
  radarStage: {
    position: 'relative',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1.4,
    borderStyle: 'dashed',
  },
  ringLabel: {
    position: 'absolute',
    fontSize: 9.5,
    fontWeight: '700',
    color: '#0F766E',
    backgroundColor: 'rgba(248, 250, 252, 0.85)',
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  centerWrap: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    borderWidth: 2.5,
    borderColor: '#338A84',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#0F172A',
    shadowOpacity: 0.14,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  centerAvatar: { width: 48, height: 48, borderRadius: 24 },
  centerFallback: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#338A84',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerInitials: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  peerDot: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#0F172A',
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  peerPct: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800' },
  legendRow: { alignItems: 'center', gap: 4, paddingHorizontal: 18 },
  legendText: { fontSize: 11.5, fontWeight: '600', color: '#475569', textAlign: 'center' },
  legendSwatches: { flexDirection: 'row', gap: 12 },
  swatch: { fontSize: 10.5, fontWeight: '700' },
  emptyBox: { alignItems: 'center', gap: 4, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  emptySub: { fontSize: 12, color: '#64748B', textAlign: 'center', lineHeight: 17 },
});
