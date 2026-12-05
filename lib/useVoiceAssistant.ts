"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  markClonedVoiceUnavailable,
  resolveClonedVoiceAudio,
} from "@/lib/voice-player";

export type AssistantState =
  | "idle"
  | "listening"
  | "processing"
  | "speaking"
  | "success"
  | "error";

export interface VoiceProfile {
  voiceURI: string;
  lang: string;
  pitch: number;
  rate: number;
  volume: number;
}

export const DEFAULT_VOICE_PROFILE: VoiceProfile = {
  voiceURI: "",
  lang: "en-IN",
  pitch: 1.0,
  rate: 0.98,
  volume: 1.0,
};

interface SpeechRecognitionAlternativeLike {
  readonly transcript: string;
  readonly confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
  readonly message: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructorLike = new () => SpeechRecognitionLike;

interface BrowserSpeechWindow extends Window {
  SpeechRecognition?: SpeechRecognitionConstructorLike;
  webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
}

function getSpeechRecognitionConstructor():
  | SpeechRecognitionConstructorLike
  | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as BrowserSpeechWindow;
  return w.SpeechRecognition || w.webkitSpeechRecognition;
}

const emptySubscribe = () => () => {};

function useSpeechCapabilities() {
  const isSpeechSupported = useSyncExternalStore(
    emptySubscribe,
    () => Boolean(getSpeechRecognitionConstructor()),
    () => false
  );

  const isSynthesisSupported = useSyncExternalStore(
    emptySubscribe,
    () => typeof window !== "undefined" && "speechSynthesis" in window,
    () => false
  );

  return { isSpeechSupported, isSynthesisSupported };
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function pickPreferredVoice(
  voices: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;

  const englishVoices = voices.filter((v) =>
    v.lang.toLowerCase().startsWith("en")
  );
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  return (
    pool.find((v) => v.lang.toLowerCase() === "en-in") ??
    pool.find((v) => /natural|google|microsoft|samantha|daniel/i.test(v.name)) ??
    pool.find((v) => v.default) ??
    pool[0] ??
    null
  );
}

function resolveVoiceForProfile(
  voices: SpeechSynthesisVoice[],
  profile: VoiceProfile
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;

  if (profile.voiceURI) {
    const exactMatch = voices.find((v) => v.voiceURI === profile.voiceURI);
    if (exactMatch) return exactMatch;
  }

  if (profile.lang) {
    const targetLang = profile.lang.toLowerCase();
    const langMatch =
      voices.find((v) => v.lang.toLowerCase() === targetLang) ??
      voices.find((v) =>
        v.lang.toLowerCase().startsWith(`${targetLang.split("-")[0]}-`)
      );
    if (langMatch) return langMatch;
  }

  return pickPreferredVoice(voices);
}

export interface UseVoiceAssistantOptions {
  onAlternatives: (alternatives: string[]) => void;
}

export function useVoiceAssistant({ onAlternatives }: UseVoiceAssistantOptions) {
  const { isSpeechSupported, isSynthesisSupported } = useSpeechCapabilities();

  const [state, setState] = useState<AssistantState>("idle");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [transcriptPreview, setTranscriptPreview] = useState<string>("");
  const [conversationMode, setConversationModeState] = useState<boolean>(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>(
    []
  );
  const [voiceProfile, setVoiceProfileState] = useState<VoiceProfile>(
    DEFAULT_VOICE_PROFILE
  );
  const [isPreviewActive, setIsPreviewActive] = useState<boolean>(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoListenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const voiceProfileRef = useRef<VoiceProfile>(DEFAULT_VOICE_PROFILE);
  const onAlternativesRef = useRef(onAlternatives);
  const cancelledByUserRef = useRef(false);
  const stateRef = useRef<AssistantState>("idle");
  const conversationModeRef = useRef<boolean>(false);
  const noSpeechCountRef = useRef<number>(0);
  const isPreviewActiveRef = useRef<boolean>(false);
  const utteranceTokenRef = useRef<number>(0);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const isAudioPendingRef = useRef<boolean>(false);

  useEffect(() => {
    onAlternativesRef.current = onAlternatives;
  }, [onAlternatives]);

  const updateState = useCallback((next: AssistantState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const setVoiceProfile = useCallback(
    (
      updater:
        | VoiceProfile
        | ((prev: VoiceProfile) => VoiceProfile)
    ) => {
      setVoiceProfileState((prev) => {
        const raw = typeof updater === "function" ? updater(prev) : updater;
        const normalized: VoiceProfile = {
          voiceURI: raw.voiceURI,
          lang: raw.lang || "en-IN",
          pitch: clamp(raw.pitch, 0.5, 2.0),
          rate: clamp(raw.rate, 0.5, 1.5),
          volume: clamp(raw.volume, 0, 1),
        };
        voiceProfileRef.current = normalized;
        return normalized;
      });
    },
    []
  );

  const resetVoiceProfile = useCallback(() => {
    voiceProfileRef.current = DEFAULT_VOICE_PROFILE;
    setVoiceProfileState(DEFAULT_VOICE_PROFILE);
  }, []);

  const clearTimers = useCallback(() => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    if (autoListenTimerRef.current) {
      clearTimeout(autoListenTimerRef.current);
      autoListenTimerRef.current = null;
    }
  }, []);

  const setConversationMode = useCallback(
    (enabled: boolean) => {
      conversationModeRef.current = enabled;
      setConversationModeState(enabled);
      noSpeechCountRef.current = 0;
      if (!enabled && autoListenTimerRef.current) {
        clearTimeout(autoListenTimerRef.current);
        autoListenTimerRef.current = null;
      }
    },
    []
  );

  const scheduleReturnToIdle = useCallback(
    (delayMs: number) => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => {
        if (stateRef.current !== "listening" && stateRef.current !== "speaking") {
          updateState("idle");
        }
      }, delayMs);
    },
    [updateState]
  );

  // Synchronize available browser synthesis voices via getVoices() + voiceschanged
  useEffect(() => {
    if (!isSynthesisSupported) return;

    const synth = window.speechSynthesis;
    const syncVoices = () => {
      const voices = synth.getVoices();
      voicesRef.current = voices;
      setAvailableVoices(voices);
    };

    syncVoices();
    synth.addEventListener?.("voiceschanged", syncVoices);

    return () => {
      synth.removeEventListener?.("voiceschanged", syncVoices);
    };
  }, [isSynthesisSupported]);

  const stopActiveAudio = useCallback(() => {
    isAudioPendingRef.current = false;
    const audio = activeAudioRef.current;
    if (audio) {
      activeAudioRef.current = null;
      audio.onplaying = null;
      audio.onended = null;
      audio.onerror = null;
      try {
        audio.pause();
        audio.currentTime = 0;
        audio.removeAttribute("src");
        audio.load();
      } catch {
        // Ignore teardown errors on audio element
      }
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    utteranceTokenRef.current += 1;
    if (autoListenTimerRef.current) {
      clearTimeout(autoListenTimerRef.current);
      autoListenTimerRef.current = null;
    }
    isPreviewActiveRef.current = false;
    setIsPreviewActive(false);
    stopActiveAudio();
    if (isSynthesisSupported) {
      window.speechSynthesis.cancel();
    }
    if (stateRef.current === "speaking") {
      updateState("idle");
    }
  }, [isSynthesisSupported, stopActiveAudio, updateState]);

  const cancelListening = useCallback(() => {
    cancelledByUserRef.current = true;
    if (autoListenTimerRef.current) {
      clearTimeout(autoListenTimerRef.current);
      autoListenTimerRef.current = null;
    }
    const active = recognitionRef.current;
    if (active) {
      recognitionRef.current = null;
      try {
        active.abort();
      } catch {
        // Ignore abort errors on already-stopped instance
      }
    }
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    updateState("idle");
  }, [updateState]);

  const startListeningRef = useRef<() => void>(() => {});

  const speak = useCallback(
    (
      displayText: string,
      options?: {
        speechText?: string;
        finalState?: "success" | "error" | "idle";
        allowConversationContinue?: boolean;
        updateStatus?: boolean;
        isPreview?: boolean;
        useClonedVoice?: boolean;
        profileOverride?: VoiceProfile;
        onComplete?: () => void;
      }
    ) => {
      const targetEndState = options?.finalState ?? "idle";
      const spokenText = options?.speechText ?? displayText;
      const allowContinue = options?.allowConversationContinue ?? true;
      const shouldUpdateStatus = options?.updateStatus ?? true;
      const isPreview = options?.isPreview ?? false;
      const useClonedVoice = options?.useClonedVoice ?? !isPreview;
      const activeProfile = options?.profileOverride ?? voiceProfileRef.current;

      if (shouldUpdateStatus) {
        setStatusMessage(displayText);
      }
      clearTimers();

      // Prevent microphone recognition while speech or preview is active
      if (recognitionRef.current) {
        cancelledByUserRef.current = true;
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore abort errors
        }
        recognitionRef.current = null;
      }

      const token = ++utteranceTokenRef.current;
      isPreviewActiveRef.current = isPreview;
      setIsPreviewActive(isPreview);

      // Enforce single-response playback by cancelling any ongoing audio or synthesis
      stopActiveAudio();
      if (isSynthesisSupported) {
        window.speechSynthesis.cancel();
      }

      const trimmedSpeech = spokenText.trim();
      if (!trimmedSpeech) {
        isPreviewActiveRef.current = false;
        setIsPreviewActive(false);
        updateState(targetEndState);
        options?.onComplete?.();
        if (targetEndState === "success") {
          scheduleReturnToIdle(2200);
        } else if (targetEndState === "error") {
          scheduleReturnToIdle(4000);
        }
        return;
      }

      let finished = false;
      const completePlayback = (errored = false) => {
        if (finished || token !== utteranceTokenRef.current) return;
        finished = true;

        isAudioPendingRef.current = false;
        isPreviewActiveRef.current = false;
        setIsPreviewActive(false);

        updateState(targetEndState);
        options?.onComplete?.();

        const shouldAutoListen =
          !errored &&
          !isPreview &&
          allowContinue &&
          conversationModeRef.current &&
          !document.hidden &&
          Boolean(getSpeechRecognitionConstructor());

        if (shouldAutoListen) {
          autoListenTimerRef.current = setTimeout(() => {
            if (
              conversationModeRef.current &&
              !isPreviewActiveRef.current &&
              !isAudioPendingRef.current &&
              !activeAudioRef.current &&
              !document.hidden &&
              stateRef.current !== "speaking" &&
              stateRef.current !== "listening"
            ) {
              startListeningRef.current();
            }
          }, 380);
        } else if (targetEndState === "success") {
          scheduleReturnToIdle(1800);
        } else if (targetEndState === "error") {
          scheduleReturnToIdle(3600);
        }
      };

      const startBrowserSynthesis = () => {
        if (token !== utteranceTokenRef.current) return;

        if (!isSynthesisSupported) {
          completePlayback(false);
          return;
        }

        const synth = window.speechSynthesis;
        const liveVoices = synth.getVoices();
        if (liveVoices.length > 0 && voicesRef.current.length === 0) {
          voicesRef.current = liveVoices;
          setAvailableVoices(liveVoices);
        }
        const voices = liveVoices.length > 0 ? liveVoices : voicesRef.current;
        const selectedVoice = resolveVoiceForProfile(voices, activeProfile);

        const utterance = new SpeechSynthesisUtterance(trimmedSpeech);
        utterance.pitch = clamp(activeProfile.pitch, 0.5, 2.0);
        utterance.rate = clamp(activeProfile.rate, 0.5, 1.5);
        utterance.volume = clamp(activeProfile.volume, 0, 1);
        utterance.lang = selectedVoice?.lang || activeProfile.lang || "en-IN";
        if (selectedVoice) {
          utterance.voice = selectedVoice;
        }

        utterance.onstart = () => {
          if (token !== utteranceTokenRef.current) return;
          updateState("speaking");
        };
        utterance.onend = () => completePlayback(false);
        utterance.onerror = () => completePlayback(true);

        if (!isPreview) {
          updateState("speaking");
        }

        try {
          synth.speak(utterance);
        } catch {
          completePlayback(true);
        }
      };

      // Try pre-generated Pocket TTS cloned voice first for normal assistant responses
      const clonedMatch = useClonedVoice
        ? resolveClonedVoiceAudio(trimmedSpeech)
        : null;

      if (clonedMatch && typeof Audio !== "undefined") {
        const audio = new Audio(clonedMatch.audioUrl);
        audio.preload = "auto";
        audio.volume = clamp(activeProfile.volume, 0, 1);
        activeAudioRef.current = audio;
        isAudioPendingRef.current = true;

        let hasStartedPlaying = false;

        audio.onplaying = () => {
          if (token !== utteranceTokenRef.current) return;
          hasStartedPlaying = true;
          isAudioPendingRef.current = false;
          updateState("speaking");
        };

        audio.onended = () => {
          if (token !== utteranceTokenRef.current) return;
          stopActiveAudio();
          completePlayback(false);
        };

        audio.onerror = () => {
          if (token !== utteranceTokenRef.current) return;
          stopActiveAudio();
          if (!hasStartedPlaying) {
            markClonedVoiceUnavailable(clonedMatch.audioUrl);
            startBrowserSynthesis();
          } else {
            completePlayback(true);
          }
        };

        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch((err: unknown) => {
            if (token !== utteranceTokenRef.current) return;
            stopActiveAudio();
            if (!hasStartedPlaying) {
              const errName =
                err && typeof err === "object" && "name" in err
                  ? String((err as { name?: unknown }).name)
                  : "";
              // Only cache URL as missing when it's not an autoplay gesture restriction
              if (errName !== "NotAllowedError" && errName !== "AbortError") {
                markClonedVoiceUnavailable(clonedMatch.audioUrl);
              }
              startBrowserSynthesis();
            }
          });
        }
        return;
      }

      startBrowserSynthesis();
    },
    [clearTimers, isSynthesisSupported, scheduleReturnToIdle, stopActiveAudio, updateState]
  );

  const previewVoice = useCallback(
    (text: string, profileOverride?: VoiceProfile) => {
      speak(text, {
        speechText: text,
        finalState: "idle",
        allowConversationContinue: false,
        updateStatus: false,
        isPreview: true,
        useClonedVoice: false,
        profileOverride,
      });
    },
    [speak]
  );

  const startListening = useCallback(() => {
    // Never listen while assistant is speaking, loading audio, processing, or previewing a voice
    if (
      stateRef.current === "speaking" ||
      stateRef.current === "processing" ||
      isPreviewActiveRef.current ||
      isAudioPendingRef.current ||
      activeAudioRef.current !== null ||
      (isSynthesisSupported &&
        (window.speechSynthesis.speaking || window.speechSynthesis.pending))
    ) {
      return;
    }

    if (stateRef.current === "listening") {
      setConversationMode(false);
      cancelListening();
      setStatusMessage("Listening cancelled. Click to speak or type below.");
      return;
    }

    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      setConversationMode(false);
      updateState("error");
      setStatusMessage(
        "Voice recognition isn't supported in this browser. Type a question below."
      );
      scheduleReturnToIdle(4500);
      return;
    }

    clearTimers();
    cancelledByUserRef.current = false;

    const recognition = new RecognitionCtor();
    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;

    recognition.onresult = (event) => {
      const alternatives: string[] = [];
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (!result.isFinal) continue;
        for (let j = 0; j < result.length; j += 1) {
          const text = result[j]?.transcript?.trim();
          if (text) alternatives.push(text);
        }
      }

      recognitionRef.current = null;

      if (alternatives.length === 0) {
        updateState("error");
        setStatusMessage("I didn't catch that. Please try speaking again.");
        scheduleReturnToIdle(3500);
        return;
      }

      noSpeechCountRef.current = 0;
      setTranscriptPreview(alternatives[0]);
      updateState("processing");
      onAlternativesRef.current(alternatives);
    };

    recognition.onerror = (event) => {
      recognitionRef.current = null;

      if (cancelledByUserRef.current || event.error === "aborted") {
        updateState("idle");
        return;
      }

      let message = "Something went wrong. Please try again or type below.";
      if (
        event.error === "not-allowed" ||
        event.error === "service-not-allowed"
      ) {
        setConversationMode(false);
        message =
          "Microphone access was denied. You can type a question below.";
      } else if (event.error === "no-speech") {
        noSpeechCountRef.current += 1;
        if (conversationModeRef.current && noSpeechCountRef.current >= 2) {
          setConversationMode(false);
          message = "Conversation mode paused after no speech. Click to resume.";
        } else {
          message = "No speech detected. Click to try again or type below.";
        }
      } else if (event.error === "audio-capture") {
        setConversationMode(false);
        message = "No microphone detected. You can type a question below.";
      } else if (event.error === "network") {
        setConversationMode(false);
        message =
          "Speech service network error. Check your connection or type below.";
      }

      updateState("error");
      setStatusMessage(message);
      scheduleReturnToIdle(4500);
    };

    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
        if (stateRef.current === "listening") {
          updateState("idle");
        }
      }
    };

    recognitionRef.current = recognition;
    updateState("listening");
    setStatusMessage("Listening...");

    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setConversationMode(false);
      updateState("error");
      setStatusMessage("Could not start microphone. Type a question below.");
      scheduleReturnToIdle(4000);
    }
  }, [
    cancelListening,
    clearTimers,
    isSynthesisSupported,
    scheduleReturnToIdle,
    setConversationMode,
    updateState,
  ]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  // Stop recognition, speech, and conversation mode when page hides or unmounts
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        setConversationMode(false);
        cancelListening();
        stopSpeaking();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      clearTimers();
      stopActiveAudio();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
        recognitionRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [cancelListening, clearTimers, setConversationMode, stopActiveAudio, stopSpeaking]);

  return {
    state,
    setState: updateState,
    statusMessage,
    setStatusMessage,
    transcriptPreview,
    setTranscriptPreview,
    conversationMode,
    setConversationMode,
    availableVoices,
    voiceProfile,
    setVoiceProfile,
    resetVoiceProfile,
    isPreviewActive,
    isSpeechSupported,
    isSynthesisSupported,
    startListening,
    cancelListening,
    speak,
    previewVoice,
    stopSpeaking,
    scheduleReturnToIdle,
  };
}
