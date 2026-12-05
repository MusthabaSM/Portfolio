"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getProjectArchitecture } from "@/data/project-architectures";

export type ArchitectureViewMode = "overview" | "walkthrough";

export interface WalkthroughState {
  active: boolean;
  paused: boolean;
  projectId: string | null;
  stepIndex: number;
}

export type FocusZoomBehavior = "preserve" | "walkthrough-enter";

export interface ViewportCommand {
  type: "fit" | "focus-node" | "reset-layout";
  nodeId?: string;
  zoomBehavior?: FocusZoomBehavior;
  nonce: number;
}

export interface ArchitectureNarratorHandlers {
  narrateNode: (projectId: string, nodeId: string) => void;
  narrateWalkthroughStep: (projectId: string, stepIndex: number) => void;
  stopNarration: () => void;
}

interface OpenArchitectureOptions {
  selectNodeId?: string;
  startWalkthrough?: boolean;
  opener?: HTMLElement | null;
}

interface ProjectArchitectureContextValue {
  openProjectId: string | null;
  selectedNodeId: string | null;
  viewMode: ArchitectureViewMode;
  walkthrough: WalkthroughState;
  canvasReadyProjectId: string | null;
  viewportCommand: ViewportCommand | null;
  layoutResetVersion: number;
  openArchitecture: (projectId: string, options?: OpenArchitectureOptions) => void;
  closeArchitecture: (restoreFocus?: boolean) => void;
  selectNode: (nodeId: string | null, focusViewport?: boolean) => void;
  startWalkthrough: (projectId?: string) => void;
  pauseWalkthrough: () => void;
  resumeWalkthrough: () => void;
  stopWalkthrough: () => void;
  returnToOverview: () => void;
  nextWalkthroughStep: (speakStep?: boolean) => boolean;
  previousWalkthroughStep: (speakStep?: boolean) => boolean;
  requestFitView: () => void;
  requestResetLayout: () => void;
  requestFocusNode: (nodeId: string, zoomBehavior?: FocusZoomBehavior) => void;
  notifyCanvasReady: (projectId: string) => void;
  registerNarrator: (handlers: ArchitectureNarratorHandlers | null) => void;
  explainNodeViaVoice: (projectId: string, nodeId: string) => void;
}

const INITIAL_WALKTHROUGH: WalkthroughState = {
  active: false,
  paused: false,
  projectId: null,
  stepIndex: 0,
};

const ProjectArchitectureContext =
  createContext<ProjectArchitectureContextValue | null>(null);

export function ProjectArchitectureProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [openProjectId, setOpenProjectId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ArchitectureViewMode>("overview");
  const [walkthrough, setWalkthrough] =
    useState<WalkthroughState>(INITIAL_WALKTHROUGH);
  const [canvasReadyProjectId, setCanvasReadyProjectId] = useState<
    string | null
  >(null);
  const [viewportCommand, setViewportCommand] =
    useState<ViewportCommand | null>(null);
  const [layoutResetVersion, setLayoutResetVersion] = useState(0);

  const openerElementRef = useRef<HTMLElement | null>(null);
  const narratorRef = useRef<ArchitectureNarratorHandlers | null>(null);
  const nonceRef = useRef(0);
  const viewModeRef = useRef<ArchitectureViewMode>("overview");
  const walkthroughRef = useRef<WalkthroughState>(INITIAL_WALKTHROUGH);
  const openProjectIdRef = useRef<string | null>(null);
  const selectedNodeIdRef = useRef<string | null>(null);

  const setViewModeSynced = useCallback((next: ArchitectureViewMode) => {
    viewModeRef.current = next;
    setViewMode(next);
  }, []);

  const setSelectedNodeSynced = useCallback((nodeId: string | null) => {
    selectedNodeIdRef.current = nodeId;
    setSelectedNodeId(nodeId);
  }, []);

  const setWalkthroughSynced = useCallback((next: WalkthroughState) => {
    walkthroughRef.current = next;
    setWalkthrough(next);
  }, []);

  const issueViewportCommand = useCallback(
    (
      type: ViewportCommand["type"],
      nodeId?: string,
      zoomBehavior: FocusZoomBehavior = "preserve"
    ) => {
      nonceRef.current += 1;
      setViewportCommand({ type, nodeId, zoomBehavior, nonce: nonceRef.current });
    },
    []
  );

  const registerNarrator = useCallback(
    (handlers: ArchitectureNarratorHandlers | null) => {
      narratorRef.current = handlers;
    },
    []
  );

  const openArchitecture = useCallback(
    (projectId: string, options?: OpenArchitectureOptions) => {
      const arch = getProjectArchitecture(projectId);
      if (!arch) return;

      if (options?.opener !== undefined) {
        openerElementRef.current = options.opener;
      }

      const initialNodeId =
        options?.selectNodeId ??
        (options?.startWalkthrough
          ? arch.walkthroughOrder[0] ?? arch.nodes[0]?.id
          : null) ??
        null;

      if (openProjectIdRef.current !== projectId) {
        setCanvasReadyProjectId(null);
      }

      openProjectIdRef.current = projectId;
      setOpenProjectId(projectId);
      setSelectedNodeSynced(initialNodeId);

      if (options?.startWalkthrough) {
        const order = arch.walkthroughOrder;
        const stepIdx = Math.max(0, order.indexOf(initialNodeId ?? ""));
        setViewModeSynced("walkthrough");
        setWalkthroughSynced({
          active: true,
          paused: false,
          projectId,
          stepIndex: stepIdx,
        });
        if (initialNodeId) {
          issueViewportCommand("focus-node", initialNodeId, "walkthrough-enter");
        }
      } else {
        setViewModeSynced("overview");
        setWalkthroughSynced(INITIAL_WALKTHROUGH);
        if (options?.selectNodeId) {
          issueViewportCommand("focus-node", options.selectNodeId, "preserve");
        } else {
          issueViewportCommand("fit");
        }
      }
    },
    [
      issueViewportCommand,
      setSelectedNodeSynced,
      setViewModeSynced,
      setWalkthroughSynced,
    ]
  );

  const closeArchitecture = useCallback(
    (restoreFocus = false) => {
      narratorRef.current?.stopNarration();
      openProjectIdRef.current = null;
      setOpenProjectId(null);
      setSelectedNodeSynced(null);
      setCanvasReadyProjectId(null);
      setViewModeSynced("overview");
      setWalkthroughSynced(INITIAL_WALKTHROUGH);

      if (restoreFocus && openerElementRef.current) {
        const btn = openerElementRef.current;
        openerElementRef.current = null;
        requestAnimationFrame(() => btn.focus({ preventScroll: true }));
      } else {
        openerElementRef.current = null;
      }
    },
    [setSelectedNodeSynced, setViewModeSynced, setWalkthroughSynced]
  );

  const selectNode = useCallback(
    (nodeId: string | null, focusViewport = false) => {
      // Manual node selection pauses an active autoplay walkthrough cleanly
      if (walkthroughRef.current.active && !walkthroughRef.current.paused) {
        narratorRef.current?.stopNarration();
        const projectId = openProjectIdRef.current;
        const arch = projectId ? getProjectArchitecture(projectId) : undefined;
        const idx =
          arch && nodeId ? arch.walkthroughOrder.indexOf(nodeId) : -1;
        setWalkthroughSynced({
          ...walkthroughRef.current,
          paused: true,
          stepIndex: idx >= 0 ? idx : walkthroughRef.current.stepIndex,
        });
      } else if (walkthroughRef.current.active && nodeId) {
        const projectId = openProjectIdRef.current;
        const arch = projectId ? getProjectArchitecture(projectId) : undefined;
        const idx = arch ? arch.walkthroughOrder.indexOf(nodeId) : -1;
        if (idx >= 0) {
          setWalkthroughSynced({
            ...walkthroughRef.current,
            stepIndex: idx,
          });
        }
      }

      setSelectedNodeSynced(nodeId);
      if (nodeId && focusViewport) {
        issueViewportCommand("focus-node", nodeId, "preserve");
      }
    },
    [issueViewportCommand, setSelectedNodeSynced, setWalkthroughSynced]
  );

  const startWalkthrough = useCallback(
    (projectIdArg?: string) => {
      const targetProjectId = projectIdArg ?? openProjectIdRef.current;
      if (!targetProjectId) return;

      const arch = getProjectArchitecture(targetProjectId);
      if (!arch || arch.walkthroughOrder.length === 0) return;

      const selectedIdx = selectedNodeIdRef.current
        ? arch.walkthroughOrder.indexOf(selectedNodeIdRef.current)
        : -1;
      const startIdx = selectedIdx >= 0 ? selectedIdx : 0;
      const targetNodeId = arch.walkthroughOrder[startIdx];

      if (openProjectIdRef.current !== targetProjectId) {
        openArchitecture(targetProjectId, {
          selectNodeId: targetNodeId,
          startWalkthrough: true,
        });
        return;
      }

      setSelectedNodeSynced(targetNodeId);
      setViewModeSynced("walkthrough");
      setWalkthroughSynced({
        active: true,
        paused: false,
        projectId: targetProjectId,
        stepIndex: startIdx,
      });
      issueViewportCommand("focus-node", targetNodeId, "walkthrough-enter");
      narratorRef.current?.narrateWalkthroughStep(targetProjectId, startIdx);
    },
    [
      issueViewportCommand,
      openArchitecture,
      setSelectedNodeSynced,
      setViewModeSynced,
      setWalkthroughSynced,
    ]
  );

  const pauseWalkthrough = useCallback(() => {
    if (!walkthroughRef.current.active) return;
    narratorRef.current?.stopNarration();
    setWalkthroughSynced({
      ...walkthroughRef.current,
      paused: true,
    });
  }, [setWalkthroughSynced]);

  const resumeWalkthrough = useCallback(() => {
    const wt = walkthroughRef.current;
    if (!wt.active || !wt.projectId) return;
    const arch = getProjectArchitecture(wt.projectId);
    if (!arch) return;
    const nodeId = arch.walkthroughOrder[wt.stepIndex];
    if (!nodeId) return;

    setSelectedNodeSynced(nodeId);
    setViewModeSynced("walkthrough");
    setWalkthroughSynced({
      ...wt,
      paused: false,
    });
    issueViewportCommand("focus-node", nodeId, "preserve");
    narratorRef.current?.narrateWalkthroughStep(wt.projectId, wt.stepIndex);
  }, [
    issueViewportCommand,
    setSelectedNodeSynced,
    setViewModeSynced,
    setWalkthroughSynced,
  ]);

  const returnToOverview = useCallback(() => {
    narratorRef.current?.stopNarration();
    setSelectedNodeSynced(null);
    setViewModeSynced("overview");
    setWalkthroughSynced(INITIAL_WALKTHROUGH);
    issueViewportCommand("fit");
  }, [
    issueViewportCommand,
    setSelectedNodeSynced,
    setViewModeSynced,
    setWalkthroughSynced,
  ]);

  const stopWalkthrough = useCallback(() => {
    returnToOverview();
  }, [returnToOverview]);

  const stepWalkthrough = useCallback(
    (delta: 1 | -1, speakStep = true): boolean => {
      const projectId =
        walkthroughRef.current.projectId ?? openProjectIdRef.current;
      if (!projectId) return false;
      const arch = getProjectArchitecture(projectId);
      if (!arch || arch.walkthroughOrder.length === 0) return false;

      const baseIndex = walkthroughRef.current.active
        ? walkthroughRef.current.stepIndex
        : Math.max(
            0,
            selectedNodeIdRef.current
              ? arch.walkthroughOrder.indexOf(selectedNodeIdRef.current)
              : 0
          );

      const nextIndex = baseIndex + delta;
      if (nextIndex < 0 || nextIndex >= arch.walkthroughOrder.length) {
        return false;
      }

      const wasWalkthrough = viewModeRef.current === "walkthrough";
      const nextNodeId = arch.walkthroughOrder[nextIndex];
      setSelectedNodeSynced(nextNodeId);
      setViewModeSynced("walkthrough");
      setWalkthroughSynced({
        active: true,
        paused: !speakStep,
        projectId,
        stepIndex: nextIndex,
      });
      issueViewportCommand(
        "focus-node",
        nextNodeId,
        wasWalkthrough ? "preserve" : "walkthrough-enter"
      );

      if (speakStep) {
        narratorRef.current?.narrateWalkthroughStep(projectId, nextIndex);
      } else {
        narratorRef.current?.stopNarration();
      }
      return true;
    },
    [
      issueViewportCommand,
      setSelectedNodeSynced,
      setViewModeSynced,
      setWalkthroughSynced,
    ]
  );

  const nextWalkthroughStep = useCallback(
    (speakStep = true) => stepWalkthrough(1, speakStep),
    [stepWalkthrough]
  );

  const previousWalkthroughStep = useCallback(
    (speakStep = true) => stepWalkthrough(-1, speakStep),
    [stepWalkthrough]
  );

  const requestFitView = useCallback(() => {
    if (viewModeRef.current === "walkthrough") {
      returnToOverview();
      return;
    }
    issueViewportCommand("fit");
  }, [issueViewportCommand, returnToOverview]);

  const requestResetLayout = useCallback(() => {
    setLayoutResetVersion((v) => v + 1);
    issueViewportCommand("reset-layout");
  }, [issueViewportCommand]);

  const requestFocusNode = useCallback(
    (nodeId: string, zoomBehavior: FocusZoomBehavior = "preserve") => {
      issueViewportCommand("focus-node", nodeId, zoomBehavior);
    },
    [issueViewportCommand]
  );

  const notifyCanvasReady = useCallback((projectId: string) => {
    if (openProjectIdRef.current === projectId) {
      setCanvasReadyProjectId(projectId);
    }
  }, []);

  const explainNodeViaVoice = useCallback(
    (projectId: string, nodeId: string) => {
      narratorRef.current?.narrateNode(projectId, nodeId);
    },
    []
  );

  const value = useMemo<ProjectArchitectureContextValue>(
    () => ({
      openProjectId,
      selectedNodeId,
      viewMode,
      walkthrough,
      canvasReadyProjectId,
      viewportCommand,
      layoutResetVersion,
      openArchitecture,
      closeArchitecture,
      selectNode,
      startWalkthrough,
      pauseWalkthrough,
      resumeWalkthrough,
      stopWalkthrough,
      returnToOverview,
      nextWalkthroughStep,
      previousWalkthroughStep,
      requestFitView,
      requestResetLayout,
      requestFocusNode,
      notifyCanvasReady,
      registerNarrator,
      explainNodeViaVoice,
    }),
    [
      openProjectId,
      selectedNodeId,
      viewMode,
      walkthrough,
      canvasReadyProjectId,
      viewportCommand,
      layoutResetVersion,
      openArchitecture,
      closeArchitecture,
      selectNode,
      startWalkthrough,
      pauseWalkthrough,
      resumeWalkthrough,
      stopWalkthrough,
      returnToOverview,
      nextWalkthroughStep,
      previousWalkthroughStep,
      requestFitView,
      requestResetLayout,
      requestFocusNode,
      notifyCanvasReady,
      registerNarrator,
      explainNodeViaVoice,
    ]
  );

  return (
    <ProjectArchitectureContext.Provider value={value}>
      {children}
    </ProjectArchitectureContext.Provider>
  );
}

export function useProjectArchitecture(): ProjectArchitectureContextValue {
  const ctx = useContext(ProjectArchitectureContext);
  if (!ctx) {
    throw new Error(
      "useProjectArchitecture must be used inside ProjectArchitectureProvider"
    );
  }
  return ctx;
}
