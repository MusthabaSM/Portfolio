"use client";

import { useState, type FormEvent } from "react";
import {
  FiMic,
  FiRotateCcw,
  FiSend,
  FiSliders,
  FiSquare,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import type { AssistantState, VoiceProfile } from "@/lib/useVoiceAssistant";
import VoiceCustomizationDrawer from "@/components/ui/voice-customization-drawer";

interface VoiceAssistantPanelProps {
  isOpen: boolean;
  state: AssistantState;
  statusMessage: string;
  transcriptPreview: string;
  followUpSuggestions: string[];
  conversationMode: boolean;
  hasLastAnswer: boolean;
  isSpeechSupported: boolean;
  showDevVoiceLab?: boolean;
  isVoiceLabOpen?: boolean;
  availableVoices?: SpeechSynthesisVoice[];
  voiceProfile?: VoiceProfile;
  isPreviewActive?: boolean;
  isSynthesisSupported?: boolean;
  onToggleVoiceLab?: () => void;
  onChangeVoiceProfile?: (
    updater: VoiceProfile | ((prev: VoiceProfile) => VoiceProfile)
  ) => void;
  onResetVoiceProfile?: () => void;
  onPlayPreview?: (text: string) => void;
  onStopPreview?: () => void;
  onClose: () => void;
  onTextSubmit: (commandText: string) => void;
  onRepeat: () => void;
  onStopSpeaking: () => void;
  onClearConversation: () => void;
  onToggleConversationMode: () => void;
}

const STATE_LABELS: Record<AssistantState, string> = {
  idle: "Portfolio Guide",
  listening: "Listening...",
  processing: "Thinking...",
  speaking: "Speaking",
  success: "Answered",
  error: "Notice",
};

export default function VoiceAssistantPanel({
  isOpen,
  state,
  statusMessage,
  transcriptPreview,
  followUpSuggestions,
  conversationMode,
  hasLastAnswer,
  isSpeechSupported,
  showDevVoiceLab = false,
  isVoiceLabOpen = false,
  availableVoices = [],
  voiceProfile,
  isPreviewActive = false,
  isSynthesisSupported = false,
  onToggleVoiceLab,
  onChangeVoiceProfile,
  onResetVoiceProfile,
  onPlayPreview,
  onStopPreview,
  onClose,
  onTextSubmit,
  onRepeat,
  onStopSpeaking,
  onClearConversation,
  onToggleConversationMode,
}: VoiceAssistantPanelProps) {
  const [inputText, setInputText] = useState("");

  if (!isOpen) return null;

  const isDevDrawerVisible = showDevVoiceLab && isVoiceLabOpen;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;
    setInputText("");
    onTextSubmit(trimmed);
  };

  return (
    <div
      role="dialog"
      aria-label="Portfolio assistant"
      className={`voice-assistant-panel pointer-events-auto ${
        isDevDrawerVisible ? "max-h-[min(78vh,640px)] overflow-y-auto" : ""
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className={`w-2 h-2 rounded-full shrink-0 ${
              state === "listening"
                ? "bg-neutral-900 dark:bg-white animate-pulse"
                : state === "error"
                ? "bg-red-600 dark:bg-red-400"
                : "bg-neutral-500 dark:bg-neutral-400"
            }`}
          />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 truncate">
            {STATE_LABELS[state]}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {state === "speaking" && (
            <button
              type="button"
              onClick={onStopSpeaking}
              aria-label="Stop speaking"
              title="Stop speaking"
              className="p-1 rounded-md text-neutral-600 hover:text-black dark:text-neutral-300 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
            >
              <FiSquare className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}

          {hasLastAnswer && state !== "speaking" && (
            <button
              type="button"
              onClick={onRepeat}
              aria-label="Repeat last answer"
              title="Repeat last answer"
              className="p-1 rounded-md text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
            >
              <FiRotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}

          {(hasLastAnswer || transcriptPreview) && (
            <button
              type="button"
              onClick={onClearConversation}
              aria-label="Clear conversation"
              title="Clear conversation"
              className="p-1 rounded-md text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
            >
              <FiTrash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}

          {showDevVoiceLab && onToggleVoiceLab && (
            <button
              type="button"
              onClick={onToggleVoiceLab}
              aria-label="Toggle developer voice customization"
              aria-expanded={isVoiceLabOpen}
              title="Voice Lab (Dev)"
              className={`p-1 rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white ${
                isVoiceLabOpen
                  ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                  : "text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white"
              }`}
            >
              <FiSliders className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close assistant panel"
            className="p-1 rounded-md text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
          >
            <FiX className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Live question + answer display */}
      <div aria-live="polite" className="space-y-1.5">
        {transcriptPreview && (
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 italic leading-snug">
            &ldquo;{transcriptPreview}&rdquo;
          </p>
        )}

        <p className="text-xs leading-relaxed text-neutral-900 dark:text-neutral-100">
          {statusMessage ||
            'Ask about Musthaba\'s projects, skills, education, or say "Show me your projects".'}
        </p>
      </div>

      {/* Contextual Follow-Up Suggestions */}
      {followUpSuggestions.length > 0 && (
        <div className="mt-2.5 pt-2 border-t border-black/10 dark:border-white/10">
          <p className="text-[10px] uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
            Suggested follow-ups
          </p>
          <div className="flex flex-wrap gap-1">
            {followUpSuggestions.slice(0, 3).map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => onTextSubmit(suggestion)}
                className="px-2 py-1 text-[11px] rounded-md bg-neutral-100 hover:bg-neutral-200 dark:bg-white/[0.08] dark:hover:bg-white/15 text-neutral-800 dark:text-neutral-200 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-900 dark:focus-visible:outline-white text-left"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Typed fallback */}
      <form
        onSubmit={handleSubmit}
        className="mt-2.5 pt-2 border-t border-black/10 dark:border-white/10 flex items-center gap-1.5"
      >
        <label htmlFor="voice-fallback-input" className="sr-only">
          Ask a question or type a command
        </label>
        <input
          id="voice-fallback-input"
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Ask or type a command..."
          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-neutral-100 dark:bg-white/[0.06] border border-black/10 dark:border-white/10 text-neutral-900 dark:text-white placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900 dark:focus:border-white"
        />
        <button
          type="submit"
          aria-label="Send question or command"
          className="p-1.5 min-w-[30px] min-h-[30px] rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center hover:opacity-85 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
        >
          <FiSend className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </form>

      {/* Footer: Optional Conversation Mode + Privacy & Voice Disclosure */}
      <div className="mt-2 pt-2 border-t border-black/10 dark:border-white/10 space-y-1.5">
        {isSpeechSupported && (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onToggleConversationMode}
              aria-pressed={conversationMode}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-medium border transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-900 dark:focus-visible:outline-white ${
                conversationMode
                  ? "bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-900 dark:border-white"
                  : "bg-transparent text-neutral-600 border-black/10 hover:text-black dark:text-neutral-400 dark:border-white/15 dark:hover:text-white"
              }`}
            >
              <FiMic className="w-3 h-3" aria-hidden="true" />
              <span>
                {conversationMode ? "Auto-listen: On" : "Auto-listen: Off"}
              </span>
            </button>

            <span className="text-[10px] text-neutral-500 dark:text-neutral-400 text-right leading-tight">
              Mic audio not stored
            </span>
          </div>
        )}

        <p className="text-[10px] text-neutral-500 dark:text-neutral-400 leading-tight">
          Voice uses an AI-generated version of Musthaba&apos;s voice · Kyutai Pocket TTS (MIT).
        </p>
      </div>

      {/* Temporary Developer-Only Voice Customization Drawer */}
      {process.env.NODE_ENV !== "production" &&
        isDevDrawerVisible &&
        voiceProfile &&
        onChangeVoiceProfile &&
        onResetVoiceProfile &&
        onPlayPreview &&
        onStopPreview && (
          <VoiceCustomizationDrawer
            assistantState={state}
            availableVoices={availableVoices}
            voiceProfile={voiceProfile}
            isPreviewActive={isPreviewActive}
            isSynthesisSupported={isSynthesisSupported}
            onChangeProfile={onChangeVoiceProfile}
            onResetProfile={onResetVoiceProfile}
            onPlayPreview={onPlayPreview}
            onStopPreview={onStopPreview}
          />
        )}
    </div>
  );
}
