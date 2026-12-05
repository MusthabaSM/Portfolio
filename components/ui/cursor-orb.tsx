"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import {
  getNavigationTarget,
  interpretPortfolioCommand,
  interpretVoiceAlternatives,
  type ArchitectureNodeAspect,
  type AssistantIntent,
  type ConversationContext,
  type NavigationTarget,
  type SessionNavigationContext,
} from "@/lib/portfolio-commands";
import {
  formatForSpeech,
  generateArchitectureNodeResponse,
  generateArchitectureOverviewResponse,
  generateKnowledgeResponse,
} from "@/lib/portfolio-responses";
import { getProjectArchitecture } from "@/data/project-architectures";
import { projectsData } from "@/data/projects";
import { useProjectArchitecture } from "@/lib/project-architecture-context";
import { useProjectGallery } from "@/lib/project-gallery-context";
import { useContactCard } from "@/lib/contact-card-context";
import {
  useVoiceAssistant,
  type AssistantState,
} from "@/lib/useVoiceAssistant";
import VoiceAssistantPanel from "@/components/ui/voice-assistant-panel";

interface EyeProjection {
  cx: number;
  cy: number;
  rxScale: number;
  ryScale: number;
  rotateDeg: number;
}

const IS_DEV_MODE = process.env.NODE_ENV !== "production";

const LEFT_REST_X = -14 / 42;
const RIGHT_REST_X = 14 / 42;
const REST_Y = -2 / 42;
const SPHERE_RADIUS = 42;

const NEUTRAL_LEFT_TRANSFORM = "translate(36px, 48px)";
const NEUTRAL_RIGHT_TRANSFORM = "translate(64px, 48px)";

const DEFAULT_SUGGESTIONS = [
  "Tell me about Musthaba",
  "What projects has he built?",
  "Is he looking for work?",
];

const INITIAL_CONVERSATION_CONTEXT: ConversationContext = {
  activeTopicId: null,
  previousTopicIds: [],
  lastIntent: null,
  lastQuestion: null,
  lastResponse: null,
  lastNavigationTarget: null,
  activeArchitectureProjectId: null,
  activeArchitectureNodeId: null,
};

function projectEyeOnSphere(
  restX: number,
  restY: number,
  yaw: number,
  pitch: number
): EyeProjection {
  const restZ = Math.sqrt(Math.max(0.01, 1 - restX * restX - restY * restY));

  const cosPitch = Math.cos(pitch);
  const sinPitch = Math.sin(pitch);
  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);

  const x1 = restX;
  const y1 = restY * cosPitch - restZ * sinPitch;
  const z1 = restY * sinPitch + restZ * cosPitch;

  const x2 = x1 * cosYaw + z1 * sinYaw;
  const y2 = y1;
  const z2 = -x1 * sinYaw + z1 * cosYaw;

  const cx = 50 + x2 * SPHERE_RADIUS;
  const cy = 50 + y2 * SPHERE_RADIUS;

  const horizontalVisibility = Math.sqrt(Math.max(0.18, 1 - x2 * x2));
  const verticalVisibility = Math.sqrt(Math.max(0.35, 1 - y2 * y2));
  const depthFactor = Math.max(0.5, z2);

  const rxScale = Math.max(
    0.46,
    horizontalVisibility * (0.68 + 0.32 * depthFactor)
  );
  const ryScale = Math.max(
    0.72,
    verticalVisibility * (0.86 + 0.14 * depthFactor)
  );

  const rotateDeg = x2 * y2 * 22;

  return { cx, cy, rxScale, ryScale, rotateDeg };
}

function formatEyeTransform(p: EyeProjection): string {
  return `translate(${p.cx.toFixed(2)}px, ${p.cy.toFixed(2)}px) rotate(${p.rotateDeg.toFixed(2)}deg) scale(${p.rxScale.toFixed(3)}, ${p.ryScale.toFixed(3)})`;
}

function navigateToTarget(
  targetInfo: NavigationTarget,
  scrollToGalleryProject?: (projectIdOrIndex: string | number) => boolean
): HTMLElement | null {
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  const behavior: ScrollBehavior = reducedMotion ? "instant" : "smooth";

  if (targetInfo.id === "top") {
    window.scrollTo({ top: 0, behavior });
    if (window.location.hash !== "#top") {
      window.history.pushState(null, "", "#top");
    }
    return null;
  }

  if (
    ((targetInfo.navSectionId === "projects" && targetInfo.level === "item") ||
      targetInfo.id === "other-explorations") &&
    scrollToGalleryProject
  ) {
    const galleryTargetId =
      targetInfo.id === "other-explorations"
        ? projectsData.find((p) => p.tier === "secondary")?.id ?? targetInfo.id
        : targetInfo.id;
    if (scrollToGalleryProject(galleryTargetId)) {
      const nextHash = `#${galleryTargetId}`;
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, "", nextHash);
      }
      return (
        document.getElementById("projects-media-frame") ??
        document.getElementById("projects-gallery-stage") ??
        document.getElementById(galleryTargetId)
      );
    }
  }

  if (
    targetInfo.id === "hero" ||
    targetInfo.id === "resume-download" ||
    targetInfo.id === "about" ||
    targetInfo.id === "about-bio"
  ) {
    const irisHost = document.getElementById("top");
    if (
      irisHost?.dataset.enhanced === "true" &&
      irisHost.dataset.arrived !== "true"
    ) {
      const topOffset = irisHost.getBoundingClientRect().top + window.scrollY;
      const revealScrollY = topOffset + Math.round(window.innerHeight);
      window.scrollTo({ top: revealScrollY, behavior: "instant" });
    }
  }

  const element = document.getElementById(targetInfo.id);
  if (!element) return null;

  const rect = element.getBoundingClientRect();
  const useCenter =
    targetInfo.scrollBlock === "center" &&
    rect.height < window.innerHeight - 160;

  element.scrollIntoView({
    behavior,
    block: useCenter ? "center" : "start",
  });

  const nextHash = `#${targetInfo.id}`;
  if (window.location.hash !== nextHash) {
    window.history.pushState(null, "", nextHash);
  }

  return element;
}

export default function CursorOrb() {
  const { setTheme } = useTheme();
  const {
    openProjectId,
    selectedNodeId,
    walkthrough,
    canvasReadyProjectId,
    openArchitecture,
    closeArchitecture,
    selectNode,
    pauseWalkthrough,
    returnToOverview,
    nextWalkthroughStep,
    previousWalkthroughStep,
    requestResetLayout,
    requestFocusNode,
    registerNarrator,
  } = useProjectArchitecture();
  const {
    activeProjectId: galleryProjectId,
    isGalleryInView,
    scrollToProject: scrollToGalleryProject,
  } = useProjectGallery();
  const { setCardSide, flipCard } = useContactCard();

  const orbRef = useRef<HTMLButtonElement>(null);
  const leftEyeRef = useRef<SVGGElement>(null);
  const rightEyeRef = useRef<SVGGElement>(null);

  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isVoiceLabOpen, setIsVoiceLabOpen] = useState(false);
  const [isHoveredOrFocused, setIsHoveredOrFocused] = useState(false);
  const [followUpSuggestions, setFollowUpSuggestions] =
    useState<string[]>(DEFAULT_SUGGESTIONS);
  const [hasLastAnswer, setHasLastAnswer] = useState(false);

  const stateRef = useRef<AssistantState>("idle");
  const isVoiceLabOpenRef = useRef(false);
  const walkthroughRef = useRef(walkthrough);
  const openProjectIdRef = useRef(openProjectId);
  const pendingArchActionRef = useRef<{
    projectId: string;
    kind: "overview" | "node" | "walkthrough";
    nodeId?: string;
    aspect?: ArchitectureNodeAspect;
    questionText: string;
  } | null>(null);
  const sessionNavRef = useRef<SessionNavigationContext>({
    lastTargetId: null,
    history: [],
  });
  const conversationRef = useRef<ConversationContext>({
    ...INITIAL_CONVERSATION_CONTEXT,
  });
  const lastNavRef = useRef<{ target: string; timestamp: number }>({
    target: "",
    timestamp: 0,
  });
  const panelAutoHideRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const highlightStateRef = useRef<{
    element: HTMLElement | null;
    timer: ReturnType<typeof setTimeout> | null;
  }>({ element: null, timer: null });

  const clearDestinationHighlight = useCallback(() => {
    if (highlightStateRef.current.timer) {
      clearTimeout(highlightStateRef.current.timer);
      highlightStateRef.current.timer = null;
    }
    if (highlightStateRef.current.element) {
      highlightStateRef.current.element.classList.remove("voice-nav-highlight");
      highlightStateRef.current.element = null;
    }
  }, []);

  const applyDestinationHighlight = useCallback(
    (element: HTMLElement | null) => {
      clearDestinationHighlight();
      if (!element) return;

      element.classList.add("voice-nav-highlight");
      highlightStateRef.current.element = element;
      highlightStateRef.current.timer = setTimeout(() => {
        element.classList.remove("voice-nav-highlight");
        if (highlightStateRef.current.element === element) {
          highlightStateRef.current.element = null;
        }
        highlightStateRef.current.timer = null;
      }, 1800);
    },
    [clearDestinationHighlight]
  );

  const clearPanelAutoHide = useCallback(() => {
    if (panelAutoHideRef.current) {
      clearTimeout(panelAutoHideRef.current);
      panelAutoHideRef.current = null;
    }
  }, []);

  const executeIntentRef = useRef<
    (intent: AssistantIntent, questionText: string) => void
  >(() => {});

  const {
    state,
    setState,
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
  } = useVoiceAssistant({
    onAlternatives: (alternatives) => {
      const { intent, matchedTranscript } = interpretVoiceAlternatives(
        alternatives,
        conversationRef.current,
        sessionNavRef.current
      );
      executeIntentRef.current(intent, matchedTranscript);
    },
  });

  const recordTopicMemory = useCallback(
    (
      nextTopicId: string | null | undefined,
      intentType: string,
      questionText: string,
      responseText: string
    ) => {
      const prev = conversationRef.current;
      if (nextTopicId && nextTopicId !== prev.activeTopicId && prev.activeTopicId) {
        prev.previousTopicIds = [
          ...prev.previousTopicIds.slice(-6),
          prev.activeTopicId,
        ];
      }
      if (nextTopicId !== undefined) {
        prev.activeTopicId = nextTopicId;
      }
      prev.lastIntent = intentType;
      prev.lastQuestion = questionText;
      prev.lastResponse = responseText;
      setHasLastAnswer(true);
    },
    []
  );

  // Sync architecture controller state into conversation memory
  useEffect(() => {
    openProjectIdRef.current = openProjectId;
    walkthroughRef.current = walkthrough;
    conversationRef.current.activeArchitectureProjectId = openProjectId;
    conversationRef.current.activeArchitectureNodeId = selectedNodeId;
  }, [openProjectId, selectedNodeId, walkthrough]);

  // Sync active scroll-driven project gallery selection into voice navigation & topic context
  useEffect(() => {
    const syncedId = isGalleryInView ? galleryProjectId : null;
    conversationRef.current.activeGalleryProjectId = syncedId;
    sessionNavRef.current.activeGalleryProjectId = syncedId;
    if (syncedId) {
      sessionNavRef.current.lastTargetId = syncedId;
      conversationRef.current.activeTopicId = syncedId;
    }
  }, [galleryProjectId, isGalleryInView]);

  const narrateWalkthroughStep = useCallback(
    (projectId: string, stepIndex: number) => {
      const arch = getProjectArchitecture(projectId);
      const nodeId = arch?.walkthroughOrder[stepIndex];
      if (!arch || !nodeId) return;

      const generated = generateArchitectureNodeResponse(
        projectId,
        nodeId,
        "overview"
      );
      setIsPanelOpen(true);
      conversationRef.current.activeArchitectureProjectId = projectId;
      conversationRef.current.activeArchitectureNodeId = nodeId;
      recordTopicMemory(
        projectId,
        "architecture-walkthrough",
        `Step ${stepIndex + 1} of ${arch.title}`,
        generated.displayText
      );
      setFollowUpSuggestions([
        "What happens next?",
        "Go to the previous step",
        "Close the workflow",
      ]);

      speak(generated.displayText, {
        speechText: generated.speechText,
        finalState: "success",
        allowConversationContinue: false,
        onComplete: () => {
          const wt = walkthroughRef.current;
          if (
            !wt.active ||
            wt.paused ||
            wt.projectId !== projectId ||
            wt.stepIndex !== stepIndex
          ) {
            return;
          }
          const advanced = nextWalkthroughStep(true);
          if (!advanced) {
            pauseWalkthrough();
            setStatusMessage(
              "Walkthrough complete. Select any stage or use Previous to revisit earlier nodes."
            );
          }
        },
      });
    },
    [
      nextWalkthroughStep,
      pauseWalkthrough,
      recordTopicMemory,
      setStatusMessage,
      speak,
    ]
  );

  const narrateNode = useCallback(
    (projectId: string, nodeId: string) => {
      const generated = generateArchitectureNodeResponse(
        projectId,
        nodeId,
        "overview"
      );
      setIsPanelOpen(true);
      conversationRef.current.activeArchitectureProjectId = projectId;
      conversationRef.current.activeArchitectureNodeId = nodeId;
      recordTopicMemory(
        projectId,
        "explain-architecture-node",
        "Explain selected stage",
        generated.displayText
      );
      setFollowUpSuggestions(generated.followUpSuggestions);
      speak(generated.displayText, {
        speechText: generated.speechText,
        finalState: generated.finalState,
        allowConversationContinue: false,
      });
    },
    [recordTopicMemory, speak]
  );

  // Register orb speech handlers with the shared architecture controller
  useEffect(() => {
    registerNarrator({
      narrateNode,
      narrateWalkthroughStep,
      stopNarration: stopSpeaking,
    });
    return () => registerNarrator(null);
  }, [narrateNode, narrateWalkthroughStep, registerNarrator, stopSpeaking]);

  // Trigger pending speech/focus once the dynamically loaded canvas initializes
  useEffect(() => {
    const pending = pendingArchActionRef.current;
    if (!pending || canvasReadyProjectId !== pending.projectId) return;

    pendingArchActionRef.current = null;

    if (pending.kind === "walkthrough") {
      narrateWalkthroughStep(pending.projectId, 0);
      return;
    }

    if (pending.kind === "node" && pending.nodeId) {
      requestFocusNode(pending.nodeId);
      const generated = generateArchitectureNodeResponse(
        pending.projectId,
        pending.nodeId,
        pending.aspect ?? "overview"
      );
      recordTopicMemory(
        pending.projectId,
        "explain-architecture-node",
        pending.questionText,
        generated.displayText
      );
      setFollowUpSuggestions(generated.followUpSuggestions);
      speak(generated.displayText, {
        speechText: generated.speechText,
        finalState: generated.finalState,
      });
      return;
    }

    const generated = generateArchitectureOverviewResponse(pending.projectId);
    recordTopicMemory(
      pending.projectId,
      "open-architecture",
      pending.questionText,
      generated.displayText
    );
    setFollowUpSuggestions(generated.followUpSuggestions);
    speak(generated.displayText, {
      speechText: generated.speechText,
      finalState: generated.finalState,
    });
  }, [
    canvasReadyProjectId,
    narrateWalkthroughStep,
    recordTopicMemory,
    requestFocusNode,
    speak,
  ]);

  useEffect(() => {
    const performNavigation = (
      targetInfo: NavigationTarget,
      recordInHistory: boolean,
      preserveCardSide = false
    ): boolean => {
      const now = Date.now();
      const isDuplicate =
        lastNavRef.current.target === targetInfo.id &&
        now - lastNavRef.current.timestamp < 650;

      if (!isDuplicate) {
        if (!preserveCardSide) {
          if (targetInfo.id === "contact" || targetInfo.id === "contact-email") {
            setCardSide("front");
          } else if (
            targetInfo.id === "contact-github" ||
            targetInfo.id === "contact-linkedin"
          ) {
            setCardSide("back");
          }
        }

        const element = navigateToTarget(targetInfo, scrollToGalleryProject);
        if (!element && targetInfo.id !== "top") {
          return false;
        }

        lastNavRef.current = { target: targetInfo.id, timestamp: now };
        if (targetInfo.id !== "top") {
          const highlightEl =
            targetInfo.navSectionId === "contact"
              ? document.getElementById("developer-card-surface") ?? element
              : targetInfo.navSectionId === "journey" &&
                  targetInfo.id !== "journey" &&
                  targetInfo.id !== "certifications"
                ? document.querySelector<HTMLElement>(
                    `[data-journey-entry="${targetInfo.id}"], [data-journey-parent="${targetInfo.id}"]`
                  ) ?? element
                : element;
          applyDestinationHighlight(highlightEl);
        } else {
          clearDestinationHighlight();
        }
      }

      sessionNavRef.current.lastTargetId = targetInfo.id;
      conversationRef.current.lastNavigationTarget = targetInfo.id;
      if (recordInHistory) {
        const hist = sessionNavRef.current.history;
        if (hist[hist.length - 1] !== targetInfo.id) {
          hist.push(targetInfo.id);
        }
      }
      return true;
    };

    executeIntentRef.current = (intent: AssistantIntent, questionText: string) => {
      clearPanelAutoHide();

      switch (intent.type) {
        case "navigate": {
          const ok = performNavigation(intent.target, true);
          if (!ok) {
            speak(`I couldn't find ${intent.target.title}.`, {
              finalState: "error",
            });
            return;
          }

          // Map navigation target ID to matching knowledge topic if available
          const relatedTopicId =
            intent.target.id === "projects"
              ? "projects-overview"
              : intent.target.id === "skills"
              ? "skills-overview"
              : intent.target.id === "about" || intent.target.id === "about-bio"
              ? "musthaba-identity"
              : intent.target.id === "certifications"
              ? "certifications-overview"
              : intent.target.id;

          recordTopicMemory(
            relatedTopicId,
            "navigate",
            questionText,
            intent.target.response
          );
          setFollowUpSuggestions(
            intent.target.navSectionId === "projects" &&
              intent.target.level === "item"
              ? ["How does it work?", "Technologies used", "Next project"]
              : ["Tell me more", "What skills does he use?", "How to contact him?"]
          );

          speak(intent.target.response, {
            speechText: formatForSpeech(intent.target.response),
            finalState: "success",
            onComplete: () => {
              if (!conversationMode && !isVoiceLabOpenRef.current) {
                panelAutoHideRef.current = setTimeout(() => {
                  setIsPanelOpen(false);
                }, 2800);
              }
            },
          });
          break;
        }

        case "history_back": {
          const hist = sessionNavRef.current.history;
          if (hist.length > 1) {
            hist.pop();
            const previousId = hist[hist.length - 1];
            const prevTarget = getNavigationTarget(previousId);
            if (prevTarget && performNavigation(prevTarget, false)) {
              recordTopicMemory(
                prevTarget.id,
                "history_back",
                questionText,
                prevTarget.response
              );
              speak(prevTarget.response, {
                speechText: formatForSpeech(prevTarget.response),
                finalState: "success",
              });
              break;
            }
          }
          setIsPanelOpen(true);
          speak("No previous destination yet.", {
            finalState: "error",
          });
          break;
        }

        case "theme": {
          setTheme(intent.value);
          const msg =
            intent.value === "dark"
              ? "Switched to dark mode."
              : "Switched to light mode.";
          recordTopicMemory(undefined, "theme", questionText, msg);
          speak(msg, {
            finalState: "success",
            onComplete: () => {
              if (!conversationMode && !isVoiceLabOpenRef.current) {
                panelAutoHideRef.current = setTimeout(() => {
                  setIsPanelOpen(false);
                }, 2400);
              }
            },
          });
          break;
        }

        case "scroll": {
          const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
          ).matches;
          const behavior: ScrollBehavior = reducedMotion ? "instant" : "smooth";

          if (intent.direction === "top") {
            window.scrollTo({ top: 0, behavior });
            clearDestinationHighlight();
            sessionNavRef.current.lastTargetId = "top";
            speak("Back to the top.", { finalState: "success" });
          } else if (intent.direction === "bottom") {
            window.scrollTo({
              top: document.documentElement.scrollHeight,
              behavior,
            });
            speak("Scrolling to the bottom.", { finalState: "success" });
          } else if (intent.direction === "down") {
            window.scrollBy({
              top: Math.round(window.innerHeight * 0.75),
              behavior,
            });
            speak("Scrolling down.", { finalState: "success" });
          } else {
            window.scrollBy({
              top: -Math.round(window.innerHeight * 0.75),
              behavior,
            });
            speak("Scrolling up.", { finalState: "success" });
          }
          break;
        }

        case "open-architecture": {
          setIsPanelOpen(true);

          if (
            openProjectIdRef.current === intent.projectId &&
            canvasReadyProjectId === intent.projectId
          ) {
            const generated = generateArchitectureOverviewResponse(
              intent.projectId
            );
            recordTopicMemory(
              intent.projectId,
              intent.type,
              questionText,
              generated.displayText
            );
            setFollowUpSuggestions(generated.followUpSuggestions);
            speak(generated.displayText, {
              speechText: generated.speechText,
              finalState: generated.finalState,
            });
          } else {
            pendingArchActionRef.current = {
              projectId: intent.projectId,
              kind: "overview",
              questionText,
            };
            openArchitecture(intent.projectId);
            setStatusMessage("Opening system architecture explorer...");
          }
          break;
        }

        case "architecture-walkthrough": {
          setIsPanelOpen(true);
          setConversationMode(false);

          if (
            openProjectIdRef.current === intent.projectId &&
            canvasReadyProjectId === intent.projectId
          ) {
            openArchitecture(intent.projectId, { startWalkthrough: true });
            narrateWalkthroughStep(intent.projectId, 0);
          } else {
            pendingArchActionRef.current = {
              projectId: intent.projectId,
              kind: "walkthrough",
              questionText,
            };
            openArchitecture(intent.projectId, { startWalkthrough: true });
            setStatusMessage("Preparing guided architecture walkthrough...");
          }
          break;
        }

        case "explain-architecture-node": {
          setIsPanelOpen(true);

          if (
            openProjectIdRef.current === intent.projectId &&
            canvasReadyProjectId === intent.projectId
          ) {
            selectNode(intent.nodeId, true);
            const generated = generateArchitectureNodeResponse(
              intent.projectId,
              intent.nodeId,
              intent.aspect ?? "overview"
            );
            recordTopicMemory(
              intent.projectId,
              intent.type,
              questionText,
              generated.displayText
            );
            setFollowUpSuggestions(generated.followUpSuggestions);
            speak(generated.displayText, {
              speechText: generated.speechText,
              finalState: generated.finalState,
            });
          } else {
            pendingArchActionRef.current = {
              projectId: intent.projectId,
              kind: "node",
              nodeId: intent.nodeId,
              aspect: intent.aspect,
              questionText,
            };
            openArchitecture(intent.projectId, { selectNodeId: intent.nodeId });
            setStatusMessage("Opening architecture stage...");
          }
          break;
        }

        case "architecture-next-step":
        case "architecture-previous-step": {
          setIsPanelOpen(true);
          setConversationMode(false);
          const activeProj = openProjectIdRef.current;
          if (!activeProj) {
            const msg = "No workflow is open yet.";
            speak(msg, { finalState: "error" });
            break;
          }
          const isNext = intent.type === "architecture-next-step";
          const moved = isNext
            ? nextWalkthroughStep(true)
            : previousWalkthroughStep(true);
          if (!moved) {
            const msg = isNext
              ? "Already at the final stage."
              : "Already at the first stage.";
            speak(msg, { finalState: "idle", allowConversationContinue: false });
          }
          break;
        }

        case "architecture-return-overview": {
          setIsPanelOpen(true);
          const activeProj = openProjectIdRef.current;
          if (!activeProj) {
            speak("No workflow is open.", {
              finalState: "idle",
            });
            break;
          }
          returnToOverview();
          if (intent.silent) {
            setConversationMode(false);
            setStatusMessage("Walkthrough stopped. Returned to overview.");
            scheduleReturnToIdle(1500);
          } else {
            const generated = generateArchitectureOverviewResponse(activeProj);
            recordTopicMemory(
              activeProj,
              intent.type,
              questionText,
              generated.displayText
            );
            setFollowUpSuggestions(generated.followUpSuggestions);
            speak(generated.displayText, {
              speechText: generated.speechText,
              finalState: generated.finalState,
            });
          }
          break;
        }

        case "reset-architecture-view": {
          setIsPanelOpen(true);
          const activeProj = openProjectIdRef.current;
          if (!activeProj) {
            speak("No workflow is open.", {
              finalState: "error",
            });
            break;
          }
          requestResetLayout();
          speak("Reset the diagram view.", {
            finalState: "success",
          });
          break;
        }

        case "close-architecture": {
          if (openProjectIdRef.current) {
            closeArchitecture(false);
            speak("Closed the architecture view.", {
              finalState: "success",
            });
          } else {
            speak("No workflow is open.", {
              finalState: "idle",
            });
          }
          break;
        }

        case "stop": {
          setConversationMode(false);
          pauseWalkthrough();
          stopSpeaking();
          setStatusMessage("Speech stopped.");
          scheduleReturnToIdle(1500);
          break;
        }

        case "contact-card": {
          setIsPanelOpen(true);
          const contactTarget = getNavigationTarget("contact");
          if (contactTarget) {
            performNavigation(contactTarget, true, true);
          }
          if (intent.side === "toggle") {
            flipCard();
          } else {
            setCardSide(intent.side);
          }
          const cardSurface = document.getElementById("developer-card-surface");
          if (cardSurface) {
            applyDestinationHighlight(cardSurface);
          }
          const speech =
            intent.side === "toggle"
              ? "Flipping the contact card."
              : intent.side === "back"
              ? "Showing card links and CV."
              : "Showing the front of the card.";
          recordTopicMemory("contact", "contact-card", questionText, speech);
          setFollowUpSuggestions(
            intent.side === "front"
              ? ["Show the back of the card", "Show me your professional links"]
              : ["Show the front of the card", "What is your email address?"]
          );
          speak(speech, {
            speechText: formatForSpeech(speech),
            finalState: "success",
          });
          break;
        }

        case "cancel": {
          setConversationMode(false);
          pauseWalkthrough();
          cancelListening();
          stopSpeaking();
          setIsPanelOpen(false);
          break;
        }

        case "introduce":
        case "explain":
        case "summarize":
        case "technologies":
        case "features":
        case "architecture":
        case "implementation":
        case "problem":
        case "results":
        case "challenges":
        case "hackathon":
        case "simulation":
        case "compare":
        case "follow-up":
        case "repeat":
        case "help":
        case "clarify":
        case "unknown": {
          setIsPanelOpen(true);
          const generated = generateKnowledgeResponse(
            intent,
            conversationRef.current
          );

          if (generated.navigateTargetId) {
            const navTarget = getNavigationTarget(generated.navigateTargetId);
            if (navTarget) {
              performNavigation(navTarget, true);
            }
          }

          if (intent.type !== "repeat" && intent.type !== "unknown" && intent.type !== "clarify") {
            recordTopicMemory(
              generated.activeTopicId,
              intent.type,
              questionText,
              generated.displayText
            );
          }

          setFollowUpSuggestions(generated.followUpSuggestions);

          speak(generated.displayText, {
            speechText: generated.speechText,
            finalState: generated.finalState,
          });
          break;
        }
      }
    };
  }, [
    applyDestinationHighlight,
    cancelListening,
    canvasReadyProjectId,
    clearDestinationHighlight,
    clearPanelAutoHide,
    closeArchitecture,
    conversationMode,
    flipCard,
    narrateWalkthroughStep,
    nextWalkthroughStep,
    openArchitecture,
    pauseWalkthrough,
    previousWalkthroughStep,
    recordTopicMemory,
    requestResetLayout,
    returnToOverview,
    scheduleReturnToIdle,
    scrollToGalleryProject,
    selectNode,
    setCardSide,
    setConversationMode,
    setStatusMessage,
    setTheme,
    speak,
    stopSpeaking,
  ]);

  // Synchronize eye expressions cleanly on state transitions
  useEffect(() => {
    stateRef.current = state;

    const leftEye = leftEyeRef.current;
    const rightEye = rightEyeRef.current;
    if (!leftEye || !rightEye) return;

    if (state === "processing") {
      leftEye.style.transform =
        "translate(44px, 37px) rotate(-6deg) scale(0.95, 0.92)";
      rightEye.style.transform =
        "translate(71px, 37px) rotate(-6deg) scale(0.84, 0.92)";
    } else if (state === "error") {
      leftEye.style.transform =
        "translate(35px, 47px) rotate(-10deg) scale(0.95, 1.08)";
      rightEye.style.transform =
        "translate(65px, 50px) rotate(10deg) scale(0.92, 0.84)";
    } else {
      leftEye.style.transform = NEUTRAL_LEFT_TRANSFORM;
      rightEye.style.transform = NEUTRAL_RIGHT_TRANSFORM;
    }
  }, [state]);

  // Direct DOM spherical cursor tracking (active only in idle state, zero React re-renders)
  useEffect(() => {
    const orb = orbRef.current;
    const leftEye = leftEyeRef.current;
    const rightEye = rightEyeRef.current;

    if (!orb || !leftEye || !rightEye) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointer = window.matchMedia("(hover: hover) and (pointer: fine)");

    let frame = 0;
    let cursorX = 0;
    let cursorY = 0;

    let centerX = 0;
    let centerY = 0;

    let lastRectKey = "";

    function measure() {
      const rect = orb!.getBoundingClientRect();
      const key = `${Math.round(rect.left)}:${Math.round(rect.top)}:${Math.round(rect.width)}:${Math.round(rect.height)}`;
      if (key === lastRectKey) return;
      lastRectKey = key;
      centerX = rect.left + rect.width / 2;
      centerY = rect.top + rect.height / 2;
    }

    function resetEyes() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (stateRef.current === "idle") {
        leftEye!.style.transform = NEUTRAL_LEFT_TRANSFORM;
        rightEye!.style.transform = NEUTRAL_RIGHT_TRANSFORM;
      }
    }

    function updateEyes() {
      frame = 0;

      if (
        stateRef.current !== "idle" ||
        motion.matches ||
        !pointer.matches
      ) {
        return;
      }

      const dx = cursorX - centerX;
      const dy = cursorY - centerY;
      const distance = Math.hypot(dx, dy);

      if (distance < 0.5) {
        resetEyes();
        return;
      }

      const intensity = Math.min(distance / 220, 1);
      const nx = (dx / distance) * intensity;
      const ny = (dy / distance) * intensity;

      const yaw = nx * 0.62;
      const pitch = -ny * 0.44;

      leftEye!.style.transform = formatEyeTransform(
        projectEyeOnSphere(LEFT_REST_X, REST_Y, yaw, pitch)
      );
      rightEye!.style.transform = formatEyeTransform(
        projectEyeOnSphere(RIGHT_REST_X, REST_Y, yaw, pitch)
      );
    }

    function handlePointer(event: PointerEvent) {
      if (
        stateRef.current !== "idle" ||
        motion.matches ||
        !pointer.matches ||
        document.hidden ||
        event.pointerType === "touch"
      ) {
        return;
      }

      cursorX = event.clientX;
      cursorY = event.clientY;

      if (!frame) {
        frame = requestAnimationFrame(updateEyes);
      }
    }

    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(orb);

    window.addEventListener("pointermove", handlePointer, { passive: true });
    window.addEventListener("resize", measure);
    window.addEventListener("blur", resetEyes);
    document.documentElement.addEventListener("pointerleave", resetEyes);
    document.addEventListener("visibilitychange", resetEyes);
    motion.addEventListener("change", resetEyes);
    pointer.addEventListener("change", resetEyes);

    return () => {
      cancelAnimationFrame(frame);

      observer.disconnect();

      window.removeEventListener("pointermove", handlePointer);
      window.removeEventListener("resize", measure);
      window.removeEventListener("blur", resetEyes);
      document.documentElement.removeEventListener("pointerleave", resetEyes);
      document.removeEventListener("visibilitychange", resetEyes);
      motion.removeEventListener("change", resetEyes);
      pointer.removeEventListener("change", resetEyes);
    };
  }, []);

  useEffect(() => {
    isVoiceLabOpenRef.current = isVoiceLabOpen;
  }, [isVoiceLabOpen]);

  // Developer-only shortcut (Alt+Shift+V) to toggle Voice Lab in development mode
  useEffect(() => {
    if (!IS_DEV_MODE) return;

    const handleDevShortcut = (event: KeyboardEvent) => {
      if (event.altKey && event.shiftKey && event.key.toLowerCase() === "v") {
        event.preventDefault();
        clearPanelAutoHide();
        setIsPanelOpen(true);
        setIsVoiceLabOpen((prev) => (isPanelOpen ? !prev : true));
      }
    };

    window.addEventListener("keydown", handleDevShortcut);
    return () => window.removeEventListener("keydown", handleDevShortcut);
  }, [clearPanelAutoHide, isPanelOpen]);

  // Escape closes assistant panel & ends active session
  useEffect(() => {
    if (!isPanelOpen && state !== "listening" && state !== "speaking") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        clearPanelAutoHide();
        setConversationMode(false);
        pauseWalkthrough();
        cancelListening();
        stopSpeaking();
        setIsVoiceLabOpen(false);
        setIsPanelOpen(false);
        orbRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    cancelListening,
    clearPanelAutoHide,
    isPanelOpen,
    pauseWalkthrough,
    setConversationMode,
    state,
    stopSpeaking,
  ]);

  useEffect(() => {
    return () => {
      clearPanelAutoHide();
      clearDestinationHighlight();
    };
  }, [clearDestinationHighlight, clearPanelAutoHide]);

  const handleOrbClick = () => {
    clearPanelAutoHide();
    setIsPanelOpen(true);

    if (state === "listening") {
      setConversationMode(false);
      cancelListening();
      setStatusMessage("Listening cancelled. Click to speak or ask below.");
      return;
    }

    if (state === "speaking") {
      setConversationMode(false);
      pauseWalkthrough();
      stopSpeaking();
      setStatusMessage("Stopped speaking. Ask another question or click to speak.");
      return;
    }

    startListening();
  };

  const handleTextSubmit = (commandText: string) => {
    clearPanelAutoHide();
    if (state === "listening") {
      cancelListening();
    }
    setTranscriptPreview(commandText);
    setState("processing");
    const intent = interpretPortfolioCommand(
      commandText,
      conversationRef.current,
      sessionNavRef.current
    );
    executeIntentRef.current(intent, commandText);
  };

  const handleClearConversation = () => {
    clearPanelAutoHide();
    clearDestinationHighlight();
    setConversationMode(false);
    pauseWalkthrough();
    cancelListening();
    stopSpeaking();
    conversationRef.current = {
      ...INITIAL_CONVERSATION_CONTEXT,
      activeArchitectureProjectId: openProjectIdRef.current,
      activeArchitectureNodeId: selectedNodeId,
    };
    sessionNavRef.current = { lastTargetId: null, history: [] };
    setTranscriptPreview("");
    setStatusMessage("");
    setHasLastAnswer(false);
    setFollowUpSuggestions(DEFAULT_SUGGESTIONS);
  };

  const handlePlayPreview = (text: string) => {
    clearPanelAutoHide();
    setConversationMode(false);
    cancelListening();
    previewVoice(text);
  };

  const handleStopPreview = () => {
    setConversationMode(false);
    stopSpeaking();
  };

  const orbAriaLabel =
    state === "listening"
      ? "Stop voice listening"
      : state === "speaking"
      ? "Stop speaking"
      : "Activate portfolio voice assistant";

  return (
    <div className="cursor-orb-root">
      <VoiceAssistantPanel
        isOpen={isPanelOpen}
        state={state}
        statusMessage={statusMessage}
        transcriptPreview={transcriptPreview}
        followUpSuggestions={followUpSuggestions}
        conversationMode={conversationMode}
        hasLastAnswer={hasLastAnswer}
        isSpeechSupported={isSpeechSupported}
        showDevVoiceLab={IS_DEV_MODE}
        isVoiceLabOpen={IS_DEV_MODE && isVoiceLabOpen}
        availableVoices={IS_DEV_MODE ? availableVoices : undefined}
        voiceProfile={IS_DEV_MODE ? voiceProfile : undefined}
        isPreviewActive={IS_DEV_MODE && isPreviewActive}
        isSynthesisSupported={IS_DEV_MODE && isSynthesisSupported}
        onToggleVoiceLab={
          IS_DEV_MODE
            ? () => {
                clearPanelAutoHide();
                setIsVoiceLabOpen((prev) => !prev);
              }
            : undefined
        }
        onChangeVoiceProfile={IS_DEV_MODE ? setVoiceProfile : undefined}
        onResetVoiceProfile={IS_DEV_MODE ? resetVoiceProfile : undefined}
        onPlayPreview={IS_DEV_MODE ? handlePlayPreview : undefined}
        onStopPreview={IS_DEV_MODE ? handleStopPreview : undefined}
        onClose={() => {
          clearPanelAutoHide();
          setConversationMode(false);
          pauseWalkthrough();
          cancelListening();
          stopSpeaking();
          setIsVoiceLabOpen(false);
          setIsPanelOpen(false);
        }}
        onTextSubmit={handleTextSubmit}
        onRepeat={() => {
          executeIntentRef.current({ type: "repeat" }, "Repeat");
        }}
        onStopSpeaking={() => {
          setConversationMode(false);
          pauseWalkthrough();
          stopSpeaking();
        }}
        onClearConversation={handleClearConversation}
        onToggleConversationMode={() => {
          setConversationMode(!conversationMode);
        }}
      />

      {!isPanelOpen && isHoveredOrFocused && (
        <span className="cursor-orb-tooltip" role="tooltip">
          {state === "listening"
            ? "Listening — click to stop"
            : state === "speaking"
            ? "Speaking — click to stop"
            : "Click to speak"}
        </span>
      )}

      <button
        ref={orbRef}
        type="button"
        onClick={handleOrbClick}
        onMouseEnter={() => setIsHoveredOrFocused(true)}
        onMouseLeave={() => setIsHoveredOrFocused(false)}
        onFocus={() => setIsHoveredOrFocused(true)}
        onBlur={() => setIsHoveredOrFocused(false)}
        aria-label={orbAriaLabel}
        aria-pressed={state === "listening"}
        aria-expanded={isPanelOpen}
        data-state={state}
        className="cursor-orb"
      >
        <div className="cursor-orb-float" aria-hidden="true">
          <svg
            viewBox="0 0 100 100"
            className="cursor-orb-svg"
            focusable="false"
            aria-hidden="true"
          >
            <circle cx="50" cy="50" r="50" fill="var(--orb-body)" />

            <g
              ref={leftEyeRef}
              className="cursor-orb-eye"
              style={{ transform: NEUTRAL_LEFT_TRANSFORM }}
            >
              <g className="cursor-orb-blink">
                <g className="cursor-orb-state-shape">
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="4.5"
                    ry="10.5"
                    fill="var(--orb-eyes)"
                  />
                </g>
              </g>
            </g>

            <g
              ref={rightEyeRef}
              className="cursor-orb-eye"
              style={{ transform: NEUTRAL_RIGHT_TRANSFORM }}
            >
              <g className="cursor-orb-blink">
                <g className="cursor-orb-state-shape">
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="4.5"
                    ry="10.5"
                    fill="var(--orb-eyes)"
                  />
                </g>
              </g>
            </g>
          </svg>
        </div>
      </button>
    </div>
  );
}
