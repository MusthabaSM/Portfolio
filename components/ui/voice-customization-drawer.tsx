"use client";

import { useMemo, useState } from "react";
import { FiCheck, FiCopy, FiPlay, FiRotateCcw, FiSquare } from "react-icons/fi";
import {
  DEFAULT_VOICE_PROFILE,
  type AssistantState,
  type VoiceProfile,
} from "@/lib/useVoiceAssistant";

export const DEFAULT_PREVIEW_TEXT =
  "Hey there! I'm your interactive portfolio companion. I can show you Musthaba's projects, explain his technical skills, and help you explore his professional journey. Where would you like to go?";

interface VoicePreset {
  id: string;
  label: string;
  pitch: number;
  rate: number;
}

const VOICE_PRESETS: VoicePreset[] = [
  { id: "cute", label: "Cute Companion", pitch: 1.3, rate: 1.05 },
  { id: "intelligent", label: "Intelligent Assistant", pitch: 1.05, rate: 0.95 },
  { id: "friendly", label: "Friendly Companion", pitch: 1.15, rate: 1.0 },
  { id: "robot", label: "Futuristic Robot", pitch: 0.85, rate: 0.95 },
  { id: "deep", label: "Deep Assistant", pitch: 0.8, rate: 0.9 },
  { id: "natural", label: "Natural Voice", pitch: 1.0, rate: 1.0 },
];

interface VoiceGroup {
  label: string;
  voices: SpeechSynthesisVoice[];
}

function groupVoices(voices: SpeechSynthesisVoice[]): VoiceGroup[] {
  const buckets = new Map<string, SpeechSynthesisVoice[]>([
    ["English — India (en-IN)", []],
    ["English — United States (en-US)", []],
    ["English — United Kingdom (en-GB)", []],
    ["English — Australia (en-AU)", []],
    ["English — Other Accents", []],
    ["Other Languages", []],
  ]);

  const sorted = [...voices].sort((a, b) => {
    const langCmp = a.lang.localeCompare(b.lang);
    return langCmp !== 0 ? langCmp : a.name.localeCompare(b.name);
  });

  for (const voice of sorted) {
    const langLower = voice.lang.toLowerCase();
    if (langLower.startsWith("en-in")) {
      buckets.get("English — India (en-IN)")!.push(voice);
    } else if (langLower.startsWith("en-us")) {
      buckets.get("English — United States (en-US)")!.push(voice);
    } else if (langLower.startsWith("en-gb")) {
      buckets.get("English — United Kingdom (en-GB)")!.push(voice);
    } else if (langLower.startsWith("en-au")) {
      buckets.get("English — Australia (en-AU)")!.push(voice);
    } else if (langLower === "en" || langLower.startsWith("en-")) {
      buckets.get("English — Other Accents")!.push(voice);
    } else {
      buckets.get("Other Languages")!.push(voice);
    }
  }

  return Array.from(buckets.entries())
    .filter(([, list]) => list.length > 0)
    .map(([label, list]) => ({ label, voices: list }));
}

interface VoiceCustomizationDrawerProps {
  assistantState: AssistantState;
  availableVoices: SpeechSynthesisVoice[];
  voiceProfile: VoiceProfile;
  isPreviewActive: boolean;
  isSynthesisSupported: boolean;
  onChangeProfile: (
    updater: VoiceProfile | ((prev: VoiceProfile) => VoiceProfile)
  ) => void;
  onResetProfile: () => void;
  onPlayPreview: (text: string) => void;
  onStopPreview: () => void;
}

export default function VoiceCustomizationDrawer({
  assistantState,
  availableVoices,
  voiceProfile,
  isPreviewActive,
  isSynthesisSupported,
  onChangeProfile,
  onResetProfile,
  onPlayPreview,
  onStopPreview,
}: VoiceCustomizationDrawerProps) {
  const [previewText, setPreviewText] = useState(DEFAULT_PREVIEW_TEXT);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">(
    "idle"
  );

  const voiceGroups = useMemo(
    () => groupVoices(availableVoices),
    [availableVoices]
  );

  const selectedVoice = useMemo(
    () =>
      voiceProfile.voiceURI
        ? availableVoices.find((v) => v.voiceURI === voiceProfile.voiceURI) ??
          null
        : null,
    [availableVoices, voiceProfile.voiceURI]
  );

  const isSelectedUnavailable =
    Boolean(voiceProfile.voiceURI) &&
    availableVoices.length > 0 &&
    !selectedVoice;

  const activePresetId = useMemo(() => {
    const match = VOICE_PRESETS.find(
      (preset) =>
        Math.abs(preset.pitch - voiceProfile.pitch) < 0.001 &&
        Math.abs(preset.rate - voiceProfile.rate) < 0.001
    );
    return match?.id ?? null;
  }, [voiceProfile.pitch, voiceProfile.rate]);

  const handleVoiceSelect = (voiceURI: string) => {
    const picked = availableVoices.find((v) => v.voiceURI === voiceURI);
    onChangeProfile((prev) => ({
      ...prev,
      voiceURI,
      lang: picked?.lang || (voiceURI ? prev.lang : DEFAULT_VOICE_PROFILE.lang),
    }));
  };

  const handleApplyPreset = (preset: VoicePreset) => {
    onChangeProfile((prev) => ({
      ...prev,
      pitch: preset.pitch,
      rate: preset.rate,
    }));
  };

  const handleResetAll = () => {
    onResetProfile();
    setPreviewText(DEFAULT_PREVIEW_TEXT);
    setCopyStatus("idle");
  };

  const handleCopyConfig = async () => {
    const configPayload = {
      voiceName: selectedVoice?.name ?? "Auto (Preferred English fallback)",
      voiceURI: voiceProfile.voiceURI,
      lang: selectedVoice?.lang ?? voiceProfile.lang,
      pitch: Number(voiceProfile.pitch.toFixed(2)),
      rate: Number(voiceProfile.rate.toFixed(2)),
      volume: Number(voiceProfile.volume.toFixed(2)),
    };

    const formatted = JSON.stringify(configPayload, null, 2);

    try {
      await navigator.clipboard.writeText(formatted);
      setCopyStatus("copied");
      setTimeout(() => setCopyStatus("idle"), 2000);
    } catch {
      setCopyStatus("error");
      setTimeout(() => setCopyStatus("idle"), 2000);
    }
  };

  const volumePercent = Math.round(voiceProfile.volume * 100);
  const isSpeaking = assistantState === "speaking";

  return (
    <div
      aria-label="Developer voice customization settings"
      className="mt-2.5 pt-2.5 border-t border-black/10 dark:border-white/10 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
          Voice Lab (Dev Only)
        </span>
        <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
          {availableVoices.length}{" "}
          {availableVoices.length === 1 ? "voice" : "voices"}
        </span>
      </div>

      {!isSynthesisSupported ? (
        <p className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-snug">
          Speech synthesis is not available in this browser.
        </p>
      ) : (
        <>
          {/* Voice Dropdown */}
          <div className="space-y-1">
            <label
              htmlFor="voice-lab-select"
              className="block text-[10px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400"
            >
              Voice
            </label>
            <select
              id="voice-lab-select"
              value={voiceProfile.voiceURI}
              onChange={(e) => handleVoiceSelect(e.target.value)}
              className="w-full px-2 py-1.5 text-[11px] rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-black/10 dark:border-white/15 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-neutral-900 dark:focus:border-white"
            >
              <option value="">Auto (Preferred English fallback)</option>
              {voiceGroups.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.voices.map((voice) => (
                    <option key={voice.voiceURI} value={voice.voiceURI}>
                      {voice.name} ({voice.lang})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            <div className="flex items-center justify-between gap-2 text-[10px] text-neutral-500 dark:text-neutral-400">
              <span className="truncate">
                {selectedVoice
                  ? selectedVoice.name
                  : availableVoices.length === 0
                  ? "Waiting for system voices..."
                  : "Auto preferred English fallback"}
              </span>
              <span className="shrink-0 font-mono">
                {selectedVoice?.lang || voiceProfile.lang}
              </span>
            </div>

            {isSelectedUnavailable && (
              <p className="text-[10px] text-neutral-600 dark:text-neutral-300 leading-tight">
                Selected voice unavailable here; automatic fallback will be
                used.
              </p>
            )}
          </div>

          {/* Presets */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Presets
              </span>
              <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
                Pitch &amp; rate
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {VOICE_PRESETS.map((preset) => {
                const isActive = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    aria-pressed={isActive}
                    className={`px-2 py-1 text-[10px] rounded-md border text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-900 dark:focus-visible:outline-white ${
                      isActive
                        ? "bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-900 dark:border-white font-medium"
                        : "bg-neutral-100/80 hover:bg-neutral-200/80 text-neutral-800 border-black/10 dark:bg-white/[0.06] dark:hover:bg-white/12 dark:text-neutral-200 dark:border-white/10"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pitch / Rate / Volume Sliders */}
          <div className="space-y-1.5">
            <div>
              <div className="flex items-center justify-between text-[10px] mb-0.5">
                <label
                  htmlFor="voice-lab-pitch"
                  className="text-neutral-600 dark:text-neutral-300"
                >
                  Pitch
                </label>
                <span className="font-mono text-neutral-800 dark:text-neutral-200">
                  {voiceProfile.pitch.toFixed(2)}
                </span>
              </div>
              <input
                id="voice-lab-pitch"
                type="range"
                min={0.5}
                max={2.0}
                step={0.05}
                value={voiceProfile.pitch}
                onChange={(e) =>
                  onChangeProfile((prev) => ({
                    ...prev,
                    pitch: Number(e.target.value),
                  }))
                }
                className="w-full accent-neutral-900 dark:accent-white cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[10px] mb-0.5">
                <label
                  htmlFor="voice-lab-rate"
                  className="text-neutral-600 dark:text-neutral-300"
                >
                  Speaking Rate
                </label>
                <span className="font-mono text-neutral-800 dark:text-neutral-200">
                  {voiceProfile.rate.toFixed(2)}x
                </span>
              </div>
              <input
                id="voice-lab-rate"
                type="range"
                min={0.5}
                max={1.5}
                step={0.05}
                value={voiceProfile.rate}
                onChange={(e) =>
                  onChangeProfile((prev) => ({
                    ...prev,
                    rate: Number(e.target.value),
                  }))
                }
                className="w-full accent-neutral-900 dark:accent-white cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[10px] mb-0.5">
                <label
                  htmlFor="voice-lab-volume"
                  className="text-neutral-600 dark:text-neutral-300"
                >
                  Volume
                </label>
                <span className="font-mono text-neutral-800 dark:text-neutral-200">
                  {volumePercent}%
                </span>
              </div>
              <input
                id="voice-lab-volume"
                type="range"
                min={0}
                max={100}
                step={1}
                value={volumePercent}
                onChange={(e) =>
                  onChangeProfile((prev) => ({
                    ...prev,
                    volume: Number(e.target.value) / 100,
                  }))
                }
                className="w-full accent-neutral-900 dark:accent-white cursor-pointer"
              />
            </div>
          </div>

          {/* Preview Text */}
          <div className="space-y-1">
            <label
              htmlFor="voice-lab-preview-text"
              className="block text-[10px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400"
            >
              Preview Text
            </label>
            <textarea
              id="voice-lab-preview-text"
              rows={3}
              value={previewText}
              onChange={(e) => setPreviewText(e.target.value)}
              placeholder="Enter custom preview text..."
              className="w-full px-2 py-1.5 text-[11px] leading-snug rounded-lg bg-neutral-100 dark:bg-white/[0.06] border border-black/10 dark:border-white/10 text-neutral-900 dark:text-white placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900 dark:focus:border-white resize-y"
            />
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={!previewText.trim()}
              onClick={() => onPlayPreview(previewText)}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-85 disabled:opacity-40 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
            >
              <FiPlay className="w-3 h-3" aria-hidden="true" />
              <span>{isPreviewActive && isSpeaking ? "Replay" : "Play Preview"}</span>
            </button>

            <button
              type="button"
              disabled={!isSpeaking && !isPreviewActive}
              onClick={onStopPreview}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-black/15 dark:border-white/15 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/10 disabled:opacity-40 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
            >
              <FiSquare className="w-3 h-3" aria-hidden="true" />
              <span>Stop Preview</span>
            </button>

            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-black/15 dark:border-white/15 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
            >
              <FiRotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>

            <button
              type="button"
              onClick={handleCopyConfig}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-black/15 dark:border-white/15 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
            >
              {copyStatus === "copied" ? (
                <FiCheck className="w-3 h-3" aria-hidden="true" />
              ) : (
                <FiCopy className="w-3 h-3" aria-hidden="true" />
              )}
              <span>
                {copyStatus === "copied"
                  ? "Copied"
                  : copyStatus === "error"
                  ? "Copy Failed"
                  : "Copy Config"}
              </span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
