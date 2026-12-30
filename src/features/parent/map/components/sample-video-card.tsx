import * as React from 'react';
import { Image, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { WebView } from 'react-native-webview';

type ParsedVideo = {
  kind: 'youtube' | 'drive' | 'other';
  embedUrl: string;
  thumbUrl: string | null;
  rawUrl: string;
};

function parseSampleVideoUrl(raw?: string | null): ParsedVideo | null {
  const url = (raw || '').trim();
  if (!url)
    return null;

  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/,
  );
  if (ytMatch?.[1]) {
    const id = ytMatch[1];
    return {
      kind: 'youtube',
      embedUrl: `https://www.youtube.com/embed/${id}?rel=0&playsinline=1&autoplay=1`,
      thumbUrl: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
      rawUrl: url,
    };
  }

  const driveMatch = url.match(
    /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([\w-]{10,})/,
  );
  if (driveMatch?.[1]) {
    const id = driveMatch[1];
    return {
      kind: 'drive',
      embedUrl: `https://drive.google.com/file/d/${id}/preview`,
      thumbUrl: null,
      rawUrl: url,
    };
  }

  return { kind: 'other', embedUrl: url, thumbUrl: null, rawUrl: url };
}

function DefaultVideoThumbnail() {
  return (
    <View style={styles.thumbBox}>
      <Svg width={44} height={44} viewBox="0 0 24 24" fill="none">
        <Rect x={2} y={4} width={20} height={16} rx={3} stroke="#64748B" strokeWidth={1.6} />
        <Circle cx={12} cy={12} r={4} fill="rgba(148,163,184,0.18)" />
        <Path d="M10.5 9.8l4 2.2-4 2.2V9.8z" fill="#94A3B8" />
      </Svg>
      <Text style={styles.defaultThumbTitle}>No Sample Video Uploaded</Text>
      <Text style={styles.defaultThumbSub}>
        Tutor has not added a YouTube or Drive demo link yet.
      </Text>
    </View>
  );
}

function PlayOverlay({
  parsed,
  onPlay,
}: {
  parsed: ParsedVideo;
  onPlay: () => void;
}) {
  return (
    <Pressable style={styles.previewWrap} onPress={onPlay}>
      {parsed.thumbUrl
        ? <Image source={{ uri: parsed.thumbUrl }} style={styles.thumbImage} resizeMode="cover" />
        : (
            <View style={styles.driveThumbBg}>
              <Text style={styles.driveLabel}>
                {parsed.kind === 'drive' ? 'Google Drive Demo Video' : 'Sample Teaching Video'}
              </Text>
            </View>
          )}
      <View style={styles.playScrim}>
        <View style={styles.playCircle}>
          <Svg width={22} height={22} viewBox="0 0 24 24" fill="#FFFFFF">
            <Path d="M8 5.5v13l11-6.5-11-6.5z" />
          </Svg>
        </View>
        <Text style={styles.playLabel}>Tap to Play Demo Class</Text>
      </View>
    </Pressable>
  );
}

export function SampleVideoCard({ videoUrl }: { videoUrl?: string | null }) {
  const [playing, setPlaying] = React.useState(false);
  const parsed = React.useMemo(() => parseSampleVideoUrl(videoUrl), [videoUrl]);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.cardTitle}>Sample Teaching Video</Text>
        {parsed
          ? (
              <Pressable onPress={() => void Linking.openURL(parsed.rawUrl)} hitSlop={6}>
                <Text style={styles.extLink}>
                  {parsed.kind === 'youtube' ? 'YouTube ↗' : parsed.kind === 'drive' ? 'Drive ↗' : 'Open ↗'}
                </Text>
              </Pressable>
            )
          : null}
      </View>

      {!parsed
        ? <DefaultVideoThumbnail />
        : !playing
            ? <PlayOverlay parsed={parsed} onPlay={() => setPlaying(true)} />
            : Platform.OS === 'web'
              ? (
                  <Pressable style={styles.webBox} onPress={() => void Linking.openURL(parsed.rawUrl)}>
                    <Text style={styles.playLabel}>▶ Open Video in Browser</Text>
                  </Pressable>
                )
              : (
                  <View style={styles.playerWrap}>
                    <WebView
                      source={{ uri: parsed.embedUrl }}
                      style={styles.webview}
                      javaScriptEnabled
                      domStorageEnabled
                      allowsFullscreenVideo
                      mediaPlaybackRequiresUserAction={false}
                    />
                  </View>
                )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  extLink: { fontSize: 12, fontWeight: '700', color: '#0D9488' },
  thumbBox: {
    height: 170,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    gap: 6,
  },
  defaultThumbTitle: { fontSize: 13.5, fontWeight: '800', color: '#E2E8F0', marginTop: 2 },
  defaultThumbSub: { fontSize: 11.5, color: '#94A3B8', textAlign: 'center', lineHeight: 16 },
  previewWrap: {
    height: 185,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    position: 'relative',
  },
  thumbImage: { width: '100%', height: '100%' },
  driveThumbBg: {
    flex: 1,
    backgroundColor: '#101D36',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 18,
  },
  driveLabel: { color: '#CBD5E1', fontSize: 12.5, fontWeight: '700' },
  playScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  playCircle: {
    width: 52,
    height: 52,
    borderRadius: 999,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  playLabel: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  playerWrap: {
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  webview: { flex: 1, backgroundColor: '#000000' },
  webBox: {
    height: 170,
    borderRadius: 12,
    backgroundColor: '#101D36',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
