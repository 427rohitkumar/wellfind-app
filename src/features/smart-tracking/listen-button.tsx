import * as React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import Svg, { Path, Rect } from 'react-native-svg';

type SpeechVoiceLike = {
  identifier: string;
  language: string;
  quality?: string;
  networkConnectionRequired?: boolean;
};

type SpeechModuleLike = {
  getAvailableVoicesAsync?: () => Promise<SpeechVoiceLike[]>;
  speak: (
    text: string,
    options?: {
      language?: string;
      voice?: string;
      rate?: number;
      pitch?: number;
      onDone?: () => void;
      onStopped?: () => void;
      onError?: () => void;
    },
  ) => void;
  stop: () => Promise<void> | void;
};

let cachedSpeech: SpeechModuleLike | null | undefined;
let cachedVoices: SpeechVoiceLike[] | null = null;
let activeStopCallback: (() => void) | null = null;

function claimActiveSpeech(cb: () => void) {
  if (activeStopCallback && activeStopCallback !== cb)
    activeStopCallback();
  activeStopCallback = cb;
}

function releaseActiveSpeech(cb: () => void) {
  if (activeStopCallback === cb)
    activeStopCallback = null;
}

function stopActiveSpeechIfOwner(cb: () => void, stopFn: () => void) {
  if (activeStopCallback === cb) {
    stopFn();
    activeStopCallback = null;
  }
}

function loadSpeech(): SpeechModuleLike | null {
  if (cachedSpeech !== undefined)
    return cachedSpeech;
  try {
    // Lazy require so older dev builds without expo-speech linked never crash on mount.

    cachedSpeech = require('expo-speech') as SpeechModuleLike;
  }
  catch {
    cachedSpeech = null;
  }
  return cachedSpeech;
}

function isDevanagariText(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

function normLang(lang?: string): string {
  return (lang || '').toLowerCase().replace(/_/g, '-');
}

function scoreVoice(v: SpeechVoiceLike): number {
  let score = 0;
  if (v.quality === 'Enhanced')
    score += 2;
  if (v.networkConnectionRequired === false)
    score += 1;
  return score;
}

function pickBestMatchingVoice(voices: SpeechVoiceLike[], prefix: string): SpeechVoiceLike | null {
  const matches = voices.filter(v => normLang(v.language).startsWith(prefix));
  if (matches.length === 0)
    return null;
  return matches.sort((a, b) => scoreVoice(b) - scoreVoice(a))[0];
}

async function resolveIndianVoice(
  mod: SpeechModuleLike,
  text: string,
): Promise<{ language: string; voice?: string }> {
  const hasHindi = isDevanagariText(text);
  const primaryPrefix = hasHindi ? 'hi-in' : 'en-in';
  const fallbackPrefix = hasHindi ? 'en-in' : 'hi-in';
  const defaultLang = hasHindi ? 'hi-IN' : 'en-IN';

  if (cachedVoices === null && typeof mod.getAvailableVoicesAsync === 'function') {
    try {
      const list = await mod.getAvailableVoicesAsync();
      cachedVoices = Array.isArray(list) ? list : [];
    }
    catch {
      cachedVoices = [];
    }
  }

  const voices = cachedVoices ?? [];
  const chosen = pickBestMatchingVoice(voices, primaryPrefix) ?? pickBestMatchingVoice(voices, fallbackPrefix);
  if (chosen) {
    return {
      language: chosen.language || defaultLang,
      voice: chosen.identifier,
    };
  }
  return { language: defaultLang };
}

export function buildSessionSpeechText(session: {
  topicCovered?: string | null;
  homeworkAssigned?: string | null;
  teacherRemarks?: string | null;
}): string {
  const parts: string[] = [];
  if (session.topicCovered?.trim())
    parts.push(`Class summary: ${session.topicCovered.trim()}.`);
  if (session.homeworkAssigned?.trim())
    parts.push(`Homework: ${session.homeworkAssigned.trim()}.`);
  if (session.teacherRemarks?.trim())
    parts.push(`Remarks: ${session.teacherRemarks.trim()}.`);
  return parts.join(' ');
}

function SpeakerIcon({ color }: { color: string }) {
  return (
    <Svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M11 5L6 9H2v6h4l5 4V5z" />
      <Path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <Path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </Svg>
  );
}

function StopSquareIcon({ color }: { color: string }) {
  return (
    <Svg width={11} height={11} viewBox="0 0 24 24" fill={color}>
      <Rect x="4" y="4" width="16" height="16" rx="3" />
    </Svg>
  );
}

export function ListenButton({
  text,
  compact = false,
}: {
  text: string;
  compact?: boolean;
}) {
  const [speaking, setSpeaking] = React.useState(false);

  const stopSelfRef = React.useRef<() => void>(() => {});
  const stopSelf = React.useCallback(() => {
    setSpeaking(false);
    releaseActiveSpeech(stopSelfRef.current);
  }, []);

  React.useEffect(() => {
    stopSelfRef.current = stopSelf;
  }, [stopSelf]);

  React.useEffect(() => {
    return () => {
      stopActiveSpeechIfOwner(stopSelfRef.current, () => {
        try {
          void loadSpeech()?.stop();
        }
        catch {
          // ignore on unmount
        }
      });
    };
  }, []);

  const cleanText = text.trim();
  if (!cleanText)
    return null;

  const handleToggle = async () => {
    const mod = loadSpeech();
    if (!mod) {
      showMessage({ message: 'Rebuild the Android app to enable audio playback.', type: 'warning' });
      return;
    }

    if (speaking) {
      try {
        void mod.stop();
      }
      catch {
        // ignore
      }
      stopSelf();
      return;
    }

    // Stop any other card currently speaking before starting this one.
    try {
      await Promise.resolve(mod.stop());
    }
    catch {
      // ignore
    }

    claimActiveSpeech(stopSelfRef.current);
    setSpeaking(true);
    try {
      const { language, voice } = await resolveIndianVoice(mod, cleanText);
      const speakFallback = () => {
        try {
          mod.speak(cleanText, {
            language: 'en-IN',
            rate: 0.92,
            pitch: 1.0,
            onDone: stopSelf,
            onStopped: stopSelf,
            onError: stopSelf,
          });
        }
        catch {
          stopSelf();
        }
      };
      mod.speak(cleanText, {
        language,
        ...(voice ? { voice } : {}),
        rate: 0.92,
        pitch: 1.0,
        onDone: stopSelf,
        onStopped: stopSelf,
        onError: voice ? speakFallback : stopSelf,
      });
    }
    catch {
      stopSelf();
    }
  };

  return (
    <Pressable
      hitSlop={6}
      style={({ pressed }) => [
        styles.pill,
        compact && styles.pillCompact,
        speaking && styles.pillActive,
        pressed && { opacity: 0.8 },
      ]}
      onPress={(e) => {
        e.stopPropagation();
        void handleToggle();
      }}
      accessibilityRole="button"
      accessibilityLabel={speaking ? 'Stop reading class summary' : 'Listen to class summary'}
    >
      {speaking ? <StopSquareIcon color="#FFFFFF" /> : <SpeakerIcon color="#0F766E" />}
      <Text style={[styles.text, speaking && styles.textActive]}>
        {speaking ? 'Stop' : 'Listen'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexShrink: 0,
  },
  pillCompact: {
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  pillActive: {
    backgroundColor: '#338A84',
    borderColor: '#338A84',
  },
  text: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0F766E',
  },
  textActive: {
    color: '#FFFFFF',
  },
});
