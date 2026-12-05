import voiceManifestJson from "@/data/voice-manifest.json";
import type { VoiceManifest, VoiceManifestEntry } from "@/lib/voice-catalog";

const MANIFEST = voiceManifestJson as VoiceManifest;

const SPEECH_TEXT_INDEX: ReadonlyMap<string, VoiceManifestEntry> = new Map(
  MANIFEST.entries.map((entry) => [entry.speechText.trim(), entry])
);

const unavailableAudioUrls = new Set<string>();

export function resolveClonedVoiceAudio(
  speechText: string
): { audioUrl: string; entry: VoiceManifestEntry } | null {
  const key = speechText.trim();
  if (!key) return null;

  const entry = SPEECH_TEXT_INDEX.get(key);
  if (!entry || !entry.audioFile) return null;

  const audioUrl = `/voice/${entry.audioFile}`;
  if (unavailableAudioUrls.has(audioUrl)) {
    return null;
  }

  return { audioUrl, entry };
}

export function markClonedVoiceUnavailable(audioUrl: string): void {
  unavailableAudioUrls.add(audioUrl);
}
