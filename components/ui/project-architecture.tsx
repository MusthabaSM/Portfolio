"use client";

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react";
import {
  Background,
  BackgroundVariant,
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useReactFlow,
  type Edge,
  type EdgeProps,
  type EdgeTypes,
  type Node,
  type NodeChangeset,
  type NodeProps,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useTheme } from "next-themes";
import { useReducedMotion } from "framer-motion";
import {
  FiActivity,
  FiArrowRight,
  FiChevronDown,
  FiCompass,
  FiCpu,
  FiDatabase,
  FiGitBranch,
  FiGlobe,
  FiLayers,
  FiMaximize2,
  FiPause,
  FiPlay,
  FiRefreshCw,
  FiServer,
  FiShare2,
  FiShield,
  FiSkipBack,
  FiSkipForward,
  FiTerminal,
  FiVolume2,
  FiX,
  FiZoomIn,
  FiZoomOut,
} from "react-icons/fi";
import {
  SiDocker,
  SiEthereum,
  SiFastapi,
  SiMaplibre,
  SiNextdotjs,
  SiPostgresql,
  SiPython,
  SiReact,
  SiScikitlearn,
  SiSolidity,
  SiTailwindcss,
  SiTypescript,
  SiWeb3Dotjs,
} from "react-icons/si";
import type {
  ArchitectureNodeKind,
  ArchitectureStep,
  ProjectArchitecture,
} from "@/data/project-architectures";
import {
  useProjectArchitecture,
  type FocusZoomBehavior,
} from "@/lib/project-architecture-context";
import { useInViewActive } from "@/lib/useInViewActive";

// Expand baseline coordinates slightly for larger, high-legibility full-screen cards
const POSITION_X_SCALE = 1.35;
const POSITION_Y_SCALE = 1.25;
const NODE_DEFAULT_WIDTH = 284;
const NODE_DEFAULT_HEIGHT = 166;
const CAMERA_TRANSITION_MS = 500;
const WALKTHROUGH_MIN_ZOOM = 0.85;
const WALKTHROUGH_IDEAL_ZOOM = 1.0;
const MIN_CANVAS_ZOOM = 0.35;
const MAX_CANVAS_ZOOM = 1.85;

function getScaledPosition(step: ArchitectureStep): { x: number; y: number } {
  return {
    x: Math.round(step.position.x * POSITION_X_SCALE),
    y: Math.round(step.position.y * POSITION_Y_SCALE),
  };
}

type ArchitectureFlowNodeData = {
  step: ArchitectureStep;
  stepNumber: number;
  isSelected: boolean;
  isRelated: boolean;
  isWalkthroughTarget: boolean;
  isDark: boolean;
  onSelectStep: (nodeId: string) => void;
};

type ArchitectureFlowEdgeData = {
  label?: string;
  isHighlighted: boolean;
  animateFlow: boolean;
  isDark: boolean;
  variant?: "default" | "feedback";
};

type ArchitectureFlowNode = Node<ArchitectureFlowNodeData, "architectureStep">;
type ArchitectureFlowEdge = Edge<ArchitectureFlowEdgeData, "architectureFlow">;

type NodeGeometryState = {
  position: { x: number; y: number };
  measured?: { width?: number; height?: number };
  dragging?: boolean;
};

type NodePopoverState = {
  nodeId: string;
  left: number;
  top: number;
};

const KIND_LABELS: Record<ArchitectureNodeKind, string> = {
  input: "Input",
  frontend: "Frontend",
  backend: "Backend API",
  database: "Data Store",
  processing: "Processing",
  ai: "AI / ML",
  blockchain: "Blockchain",
  security: "Access Control",
  integration: "Integration",
  output: "Output",
};

const KIND_ICONS: Record<
  ArchitectureNodeKind,
  ComponentType<{ className?: string }>
> = {
  input: FiTerminal,
  frontend: FiLayers,
  backend: FiServer,
  database: FiDatabase,
  processing: FiGitBranch,
  ai: FiCpu,
  blockchain: FiShare2,
  security: FiShield,
  integration: FiGlobe,
  output: FiActivity,
};

function renderTechIcon(tech: string) {
  const key = tech.toLowerCase();
  if (key.includes("react")) {
    return <SiReact className="w-4 h-4 text-sky-500" aria-hidden="true" />;
  }
  if (key.includes("next")) {
    return (
      <SiNextdotjs
        className="w-4 h-4 text-neutral-900 dark:text-white"
        aria-hidden="true"
      />
    );
  }
  if (key.includes("typescript")) {
    return (
      <SiTypescript
        className="w-4 h-4 text-blue-600 dark:text-sky-400"
        aria-hidden="true"
      />
    );
  }
  if (key.includes("postgres") || key.includes("postgis")) {
    return (
      <SiPostgresql
        className="w-4 h-4 text-sky-700 dark:text-sky-400"
        aria-hidden="true"
      />
    );
  }
  if (key.includes("maplibre")) {
    return (
      <SiMaplibre
        className="w-4 h-4 text-blue-600 dark:text-blue-400"
        aria-hidden="true"
      />
    );
  }
  if (key.includes("docker")) {
    return (
      <SiDocker
        className="w-4 h-4 text-sky-600 dark:text-sky-400"
        aria-hidden="true"
      />
    );
  }
  if (key.includes("python")) {
    return (
      <SiPython
        className="w-4 h-4 text-blue-600 dark:text-sky-400"
        aria-hidden="true"
      />
    );
  }
  if (key.includes("fastapi")) {
    return (
      <SiFastapi
        className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
        aria-hidden="true"
      />
    );
  }
  if (key.includes("scikit")) {
    return (
      <SiScikitlearn
        className="w-4 h-4 text-amber-600 dark:text-amber-400"
        aria-hidden="true"
      />
    );
  }
  if (key.includes("ethereum")) {
    return (
      <SiEthereum
        className="w-4 h-4 text-slate-700 dark:text-slate-200"
        aria-hidden="true"
      />
    );
  }
  if (key.includes("solidity")) {
    return (
      <SiSolidity
        className="w-4 h-4 text-neutral-700 dark:text-neutral-200"
        aria-hidden="true"
      />
    );
  }
  if (key.includes("web3")) {
    return (
      <SiWeb3Dotjs
        className="w-4 h-4 text-orange-600 dark:text-orange-400"
        aria-hidden="true"
      />
    );
  }
  if (key.includes("tailwind")) {
    return (
      <SiTailwindcss className="w-4 h-4 text-cyan-500" aria-hidden="true" />
    );
  }
  if (key.includes("wispr") || key.includes("web speech")) {
    return (
      <FiGlobe
        className="w-4 h-4 text-neutral-700 dark:text-neutral-200"
        aria-hidden="true"
      />
    );
  }
  return (
    <FiCpu
      className="w-4 h-4 text-neutral-600 dark:text-neutral-300"
      aria-hidden="true"
    />
  );
}

const ArchitectureNodeCard = memo(function ArchitectureNodeCard({
  data,
}: NodeProps<ArchitectureFlowNode>) {
  const {
    step,
    stepNumber,
    isSelected,
    isRelated,
    isWalkthroughTarget,
    isDark,
    onSelectStep,
  } = data;

  const KindIcon = KIND_ICONS[step.kind] ?? FiLayers;

  const surfaceStyle = isSelected
    ? isDark
      ? "bg-neutral-900 border-2 border-white text-white"
      : "bg-neutral-50 border-2 border-neutral-900 text-neutral-950"
    : isRelated
    ? isDark
      ? "bg-[#171717] border border-neutral-400 text-neutral-100"
      : "bg-white border border-neutral-600 text-neutral-900"
    : isDark
    ? "bg-[#141414] border border-white/20 text-neutral-100 hover:border-white/45"
    : "bg-white border border-black/20 text-neutral-900 hover:border-black/45";

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(event) => {
        event.stopPropagation();
        onSelectStep(step.id);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelectStep(step.id);
        }
      }}
      aria-pressed={isSelected}
      aria-label={`${step.title}, ${KIND_LABELS[step.kind]}. ${step.summary}`}
      className={`w-[284px] rounded-2xl p-4 text-left opacity-100 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white ${surfaceStyle}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        isConnectable={false}
        className="!w-2.5 !h-2.5 !border !border-neutral-500 dark:!border-neutral-400 !bg-white dark:!bg-neutral-900"
      />
      <Handle
        id="bottom-target"
        type="target"
        position={Position.Bottom}
        isConnectable={false}
        className="!w-2 !h-2 !opacity-0 !pointer-events-none"
      />

      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
          <KindIcon className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{KIND_LABELS[step.kind]}</span>
        </span>
        <span
          className={`text-[11px] font-mono px-2 py-0.5 rounded-md ${
            isWalkthroughTarget
              ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold"
              : "bg-black/[0.06] dark:bg-white/[0.1] text-neutral-700 dark:text-neutral-200"
          }`}
        >
          {isWalkthroughTarget
            ? `Active · ${stepNumber}`
            : String(stepNumber).padStart(2, "0")}
        </span>
      </div>

      <h4 className="text-base font-semibold leading-snug tracking-tight">
        {step.title}
      </h4>

      <p className="mt-1.5 text-[13px] leading-relaxed text-neutral-600 dark:text-neutral-300 line-clamp-2">
        {step.summary}
      </p>

      {step.technologies && step.technologies.length > 0 && (
        <div className="mt-3 pt-2.5 border-t border-black/10 dark:border-white/10 flex flex-wrap gap-1.5">
          {step.technologies.slice(0, 3).map((tech) => (
            <span
              key={tech}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium bg-neutral-100 dark:bg-white/[0.08] text-neutral-800 dark:text-neutral-200"
            >
              {renderTechIcon(tech)}
              <span>{tech}</span>
            </span>
          ))}
        </div>
      )}

      <Handle
        type="source"
        position={Position.Right}
        isConnectable={false}
        className="!w-2.5 !h-2.5 !border !border-neutral-500 dark:!border-neutral-400 !bg-white dark:!bg-neutral-900"
      />
      <Handle
        id="bottom-source"
        type="source"
        position={Position.Bottom}
        isConnectable={false}
        className="!w-2 !h-2 !opacity-0 !pointer-events-none"
      />
    </div>
  );
});

const ArchitectureFlowEdge = memo(function ArchitectureFlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
}: EdgeProps<ArchitectureFlowEdge>) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const isHighlighted = Boolean(data?.isHighlighted);
  const isDark = Boolean(data?.isDark);
  const animateFlow = Boolean(data?.animateFlow);
  const isFeedback = data?.variant === "feedback";

  const strokeColor = isHighlighted
    ? isDark
      ? "#ffffff"
      : "#0a0a0a"
    : isDark
    ? "rgba(255,255,255,0.42)"
    : "rgba(23,23,23,0.38)";

  const dotColor = isDark ? "#f5f5f5" : "#171717";

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: strokeColor,
          strokeWidth: isHighlighted ? 2.5 : 1.75,
          strokeDasharray: isFeedback ? "5 4" : undefined,
          transition: "stroke 160ms ease, stroke-width 160ms ease",
        }}
      />

      {animateFlow && (
        <circle
          r={isHighlighted ? 3.5 : 2.6}
          fill={dotColor}
          opacity={isHighlighted ? 0.95 : 0.68}
        >
          <animateMotion
            dur={isHighlighted ? "1.7s" : "2.5s"}
            repeatCount="indefinite"
            path={edgePath}
          />
        </circle>
      )}

      {data?.label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: "none",
            }}
            className={`px-2 py-0.5 rounded-md text-[11px] font-mono border ${
              isHighlighted
                ? isDark
                  ? "bg-neutral-900 border-white/40 text-white font-medium"
                  : "bg-white border-neutral-900/40 text-neutral-950 font-medium"
                : isDark
                ? "bg-[#121212] border-white/20 text-neutral-200"
                : "bg-white border-black/15 text-neutral-700"
            }`}
          >
            {data.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});

const nodeTypes: NodeTypes = {
  architectureStep: ArchitectureNodeCard,
};

const edgeTypes: EdgeTypes = {
  architectureFlow: ArchitectureFlowEdge,
};

function ProjectArchitectureInner({
  architecture,
}: {
  architecture: ProjectArchitecture;
}) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const prefersReducedMotion = useReducedMotion();

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasWrapperRef = useRef<HTMLDivElement>(null);

  const reactFlow = useReactFlow<ArchitectureFlowNode, ArchitectureFlowEdge>();
  const nodesInitialized = useNodesInitialized({ includeHiddenNodes: true });

  const isInViewActive = useInViewActive(containerRef, 0.1);

  const {
    selectedNodeId,
    viewMode,
    walkthrough,
    viewportCommand,
    layoutResetVersion,
    selectNode,
    closeArchitecture,
    startWalkthrough,
    pauseWalkthrough,
    resumeWalkthrough,
    returnToOverview,
    nextWalkthroughStep,
    previousWalkthroughStep,
    requestResetLayout,
    notifyCanvasReady,
    explainNodeViaVoice,
  } = useProjectArchitecture();

  const [popoverState, setPopoverState] = useState<NodePopoverState | null>(
    null
  );
  const [isTabHidden, setIsTabHidden] = useState(() =>
    typeof document !== "undefined" ? document.hidden : false
  );
  // Preserve React Flow's ResizeObserver-measured dimensions alongside dragged positions;
  // discarding `measured` keeps nodes stuck at `visibility: hidden` in @xyflow/react v13+.
  const [nodeGeoState, setNodeGeoState] = useState<{
    projectId: string;
    layoutVersion: number;
    entries: Record<string, NodeGeometryState>;
  }>(() => ({
    projectId: architecture.projectId,
    layoutVersion: layoutResetVersion,
    entries: {},
  }));

  const initialFittedProjectRef = useRef<string | null>(null);
  const hasUserInteractedRef = useRef<boolean>(false);
  const lastHandledNonceRef = useRef<number>(0);
  const nodesInitializedRef = useRef<boolean>(false);
  const pendingCameraRafRef = useRef<number | null>(null);
  const activeCameraSequenceRef = useRef<number>(0);
  const lastTargetZoomRef = useRef<{ zoom: number; expiresAt: number } | null>(
    null
  );
  const viewModeRef = useRef(viewMode);
  const selectedNodeIdRef = useRef(selectedNodeId);
  const prefersReducedMotionRef = useRef(prefersReducedMotion);

  useEffect(() => {
    nodesInitializedRef.current = nodesInitialized;
  }, [nodesInitialized]);

  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  useEffect(() => {
    selectedNodeIdRef.current = selectedNodeId;
  }, [selectedNodeId]);

  useEffect(() => {
    prefersReducedMotionRef.current = prefersReducedMotion;
  }, [prefersReducedMotion]);

  useEffect(() => {
    return () => {
      if (pendingCameraRafRef.current !== null) {
        cancelAnimationFrame(pendingCameraRafRef.current);
      }
    };
  }, []);

  // Sync tab visibility so off-tab animations stay paused
  useEffect(() => {
    const onVisChange = () => setIsTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisChange);
    return () => document.removeEventListener("visibilitychange", onVisChange);
  }, []);

  const nodeById = useMemo(
    () => new Map(architecture.nodes.map((n) => [n.id, n])),
    [architecture.nodes]
  );

  const { relatedNodeIds } = useMemo(() => {
    const related = new Set<string>();
    if (!selectedNodeId) {
      return { relatedNodeIds: related };
    }
    related.add(selectedNodeId);
    for (const e of architecture.edges) {
      if (e.target === selectedNodeId) related.add(e.source);
      if (e.source === selectedNodeId) related.add(e.target);
    }
    return { relatedNodeIds: related };
  }, [architecture.edges, selectedNodeId]);

  const shouldAnimateFlow =
    isInViewActive &&
    !isTabHidden &&
    !prefersReducedMotion;

  const isWalkthroughForThisProject =
    viewMode === "walkthrough" &&
    walkthrough.active &&
    walkthrough.projectId === architecture.projectId;

  const activeGeoEntries = useMemo(() => {
    if (nodeGeoState.projectId !== architecture.projectId) {
      return null;
    }
    return nodeGeoState.entries;
  }, [architecture.projectId, nodeGeoState]);

  const isLayoutResetActive =
    nodeGeoState.projectId === architecture.projectId &&
    nodeGeoState.layoutVersion !== layoutResetVersion;

  const activeGeoEntriesRef = useRef(activeGeoEntries);
  const isLayoutResetActiveRef = useRef(isLayoutResetActive);

  useEffect(() => {
    activeGeoEntriesRef.current = activeGeoEntries;
    isLayoutResetActiveRef.current = isLayoutResetActive;
  }, [activeGeoEntries, isLayoutResetActive]);

  const getNodeBoundsInFlow = useCallback(
    (nodeId: string) => {
      const internal = reactFlow.getInternalNode(nodeId);
      const step = nodeById.get(nodeId);
      const geo = activeGeoEntriesRef.current?.[nodeId];

      const fallbackPos = step ? getScaledPosition(step) : { x: 0, y: 0 };
      const pos =
        internal?.internals?.positionAbsolute ??
        (!isLayoutResetActiveRef.current && geo?.position
          ? geo.position
          : fallbackPos);
      const width =
        internal?.measured?.width ??
        geo?.measured?.width ??
        NODE_DEFAULT_WIDTH;
      const height =
        internal?.measured?.height ??
        geo?.measured?.height ??
        NODE_DEFAULT_HEIGHT;

      return {
        x: pos.x,
        y: pos.y,
        width,
        height,
        centerX: pos.x + width / 2,
        centerY: pos.y + height / 2,
      };
    },
    [nodeById, reactFlow]
  );

  const getNodeCenterTarget = useCallback(
    (nodeId: string, zoomBehavior: FocusZoomBehavior) => {
      const canvas = canvasWrapperRef.current;
      const bounds = getNodeBoundsInFlow(nodeId);

      const liveZoom = reactFlow.getViewport().zoom;
      const activeTarget = lastTargetZoomRef.current;
      const baselineZoom =
        activeTarget && performance.now() < activeTarget.expiresAt
          ? activeTarget.zoom
          : liveZoom;

      let maxVisibleZoom = MAX_CANVAS_ZOOM;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const horizontalPadding = Math.min(
            96,
            Math.max(32, rect.width * 0.14)
          );
          const verticalPadding = Math.min(
            180,
            Math.max(96, rect.height * 0.24)
          );
          const availableW = Math.max(120, rect.width - horizontalPadding);
          const availableH = Math.max(120, rect.height - verticalPadding);
          maxVisibleZoom = Math.max(
            MIN_CANVAS_ZOOM,
            Math.min(
              MAX_CANVAS_ZOOM,
              availableW / bounds.width,
              availableH / bounds.height
            )
          );
        }
      }

      const desiredZoom =
        zoomBehavior === "walkthrough-enter" && baselineZoom < WALKTHROUGH_MIN_ZOOM
          ? WALKTHROUGH_IDEAL_ZOOM
          : baselineZoom;

      const targetZoom = Math.max(
        MIN_CANVAS_ZOOM,
        Math.min(desiredZoom, maxVisibleZoom)
      );

      return {
        bounds,
        centerX: bounds.centerX,
        centerY: bounds.centerY,
        zoom: targetZoom,
      };
    },
    [getNodeBoundsInFlow, reactFlow]
  );

  const centerNodeInViewport = useCallback(
    (
      nodeId: string,
      zoomBehavior: FocusZoomBehavior,
      duration: number
    ) => {
      if (!nodeById.has(nodeId)) return;
      const target = getNodeCenterTarget(nodeId, zoomBehavior);
      lastTargetZoomRef.current =
        duration > 0
          ? { zoom: target.zoom, expiresAt: performance.now() + duration }
          : null;

      reactFlow.setCenter(target.centerX, target.centerY, {
        zoom: target.zoom,
        duration,
      });
    },
    [getNodeCenterTarget, nodeById, reactFlow]
  );

  const computePopoverCoordinates = useCallback(
    (nodeId: string, centeredAtZoom?: number): NodePopoverState | null => {
      const step = nodeById.get(nodeId);
      const canvas = canvasWrapperRef.current;
      if (!step || !canvas) return null;

      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;

      const bounds = getNodeBoundsInFlow(nodeId);

      let relLeft: number;
      let relTop: number;
      let relRight: number;
      let relBottom: number;

      if (centeredAtZoom !== undefined) {
        const screenW = bounds.width * centeredAtZoom;
        const screenH = bounds.height * centeredAtZoom;
        relLeft = rect.width / 2 - screenW / 2;
        relRight = rect.width / 2 + screenW / 2;
        relTop = rect.height / 2 - screenH / 2;
        relBottom = rect.height / 2 + screenH / 2;
      } else {
        const screenTopLeft = reactFlow.flowToScreenPosition({
          x: bounds.x,
          y: bounds.y,
        });
        const screenBottomRight = reactFlow.flowToScreenPosition({
          x: bounds.x + bounds.width,
          y: bounds.y + bounds.height,
        });
        relLeft = screenTopLeft.x - rect.left;
        relTop = screenTopLeft.y - rect.top;
        relRight = screenBottomRight.x - rect.left;
        relBottom = screenBottomRight.y - rect.top;
      }

      const popWidth = Math.min(340, rect.width - 24);
      const popEstimatedHeight = 290;

      // Keep clear of top-right close, bottom-left controls, bottom-centre Hide, and bottom-right Orb
      const safeMinTop = 16;
      const safeMaxBottom = rect.height - 84;
      const safeMinLeft = 12;
      const safeMaxRight = rect.width - 12;

      let left = relRight + 16;
      if (left + popWidth > safeMaxRight) {
        left = relLeft - popWidth - 16;
      }
      if (left < safeMinLeft || left + popWidth > safeMaxRight) {
        left = Math.max(
          safeMinLeft,
          Math.min(
            safeMaxRight - popWidth,
            (relLeft + relRight) / 2 - popWidth / 2
          )
        );
      }

      let top = relTop;
      if (
        left >= relLeft - popWidth &&
        left <= relRight &&
        relBottom + 14 + popEstimatedHeight <= safeMaxBottom
      ) {
        top = relBottom + 14;
      }
      top = Math.max(
        safeMinTop,
        Math.min(safeMaxBottom - popEstimatedHeight, top)
      );

      return {
        nodeId,
        left: Math.round(left),
        top: Math.round(top),
      };
    },
    [getNodeBoundsInFlow, nodeById, reactFlow]
  );

  const openNodeWithPopover = useCallback(
    (nodeId: string, focusViewport = true) => {
      const target = focusViewport
        ? getNodeCenterTarget(nodeId, "preserve")
        : null;
      selectNode(nodeId, focusViewport);
      const coords = computePopoverCoordinates(nodeId, target?.zoom);
      setPopoverState(coords ?? { nodeId, left: 16, top: 64 });
    },
    [computePopoverCoordinates, getNodeCenterTarget, selectNode]
  );

  const handleSelectNode = useCallback(
    (nodeId: string) => {
      openNodeWithPopover(nodeId, true);
    },
    [openNodeWithPopover]
  );

  const flowNodes: ArchitectureFlowNode[] = useMemo(() => {
    const orderMap = new Map(
      architecture.walkthroughOrder.map((id, idx) => [id, idx + 1])
    );

    return architecture.nodes.map((step, index) => {
      const geo = activeGeoEntries?.[step.id];
      const fallbackPos = getScaledPosition(step);
      const isSelected = selectedNodeId === step.id;
      const isRelated = Boolean(selectedNodeId) && relatedNodeIds.has(step.id);
      const isWalkthroughTarget =
        isWalkthroughForThisProject &&
        architecture.walkthroughOrder[walkthrough.stepIndex] === step.id;

      return {
        id: step.id,
        type: "architectureStep",
        position:
          !isLayoutResetActive && geo?.position ? geo.position : fallbackPos,
        ...(geo?.measured ? { measured: geo.measured } : {}),
        ...(geo?.dragging !== undefined ? { dragging: geo.dragging } : {}),
        selected: isSelected,
        data: {
          step,
          stepNumber: orderMap.get(step.id) ?? index + 1,
          isSelected,
          isRelated,
          isWalkthroughTarget,
          isDark,
          onSelectStep: handleSelectNode,
        },
      };
    });
  }, [
    activeGeoEntries,
    architecture.nodes,
    architecture.walkthroughOrder,
    handleSelectNode,
    isDark,
    isLayoutResetActive,
    isWalkthroughForThisProject,
    relatedNodeIds,
    selectedNodeId,
    walkthrough.stepIndex,
  ]);

  const flowEdges: ArchitectureFlowEdge[] = useMemo(() => {
    return architecture.edges.map((edge) => {
      const isHighlighted =
        Boolean(selectedNodeId) &&
        (edge.source === selectedNodeId || edge.target === selectedNodeId);

      return {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        ...(edge.sourceHandle ? { sourceHandle: edge.sourceHandle } : {}),
        ...(edge.targetHandle ? { targetHandle: edge.targetHandle } : {}),
        type: "architectureFlow",
        selectable: false,
        data: {
          label: edge.label,
          isHighlighted,
          animateFlow: shouldAnimateFlow,
          isDark,
          variant: edge.variant ?? "default",
        },
      };
    });
  }, [architecture.edges, isDark, selectedNodeId, shouldAnimateFlow]);

  const handleNodesChange = useCallback(
    (changes: NodeChangeset<ArchitectureFlowNode>) => {
      setNodeGeoState((prev) => {
        const sameProject = prev.projectId === architecture.projectId;
        const resetPositions =
          sameProject && prev.layoutVersion !== layoutResetVersion;

        const currentNodes: ArchitectureFlowNode[] = architecture.nodes.map(
          (step) => {
            const existing = sameProject ? prev.entries[step.id] : undefined;
            const fallbackPos = getScaledPosition(step);
            return {
              id: step.id,
              type: "architectureStep",
              position:
                !resetPositions && existing?.position
                  ? existing.position
                  : fallbackPos,
              ...(existing?.measured ? { measured: existing.measured } : {}),
              ...(existing?.dragging !== undefined
                ? { dragging: existing.dragging }
                : {}),
              data: {
                step,
                stepNumber: 1,
                isSelected: false,
                isRelated: false,
                isWalkthroughTarget: false,
                isDark,
                onSelectStep: handleSelectNode,
              },
            };
          }
        );

        const updated = changes.applyTo(currentNodes);
        const nextEntries: Record<string, NodeGeometryState> = {};
        for (const node of updated) {
          nextEntries[node.id] = {
            position: node.position,
            measured: node.measured,
            dragging: node.dragging,
          };
        }

        return {
          projectId: architecture.projectId,
          layoutVersion: layoutResetVersion,
          entries: nextEntries,
        };
      });
    },
    [
      architecture.nodes,
      architecture.projectId,
      handleSelectNode,
      isDark,
      layoutResetVersion,
    ]
  );

  // Fit diagram or center active node once React Flow finishes measuring dimensions,
  // then notify the shared controller so voice focus & narration run when ready.
  useEffect(() => {
    if (!nodesInitialized) return;

    const canvas = canvasWrapperRef.current;
    if (!canvas || canvas.clientWidth === 0 || canvas.clientHeight === 0) {
      return;
    }

    const duration = prefersReducedMotionRef.current ? 0 : CAMERA_TRANSITION_MS;

    if (initialFittedProjectRef.current !== architecture.projectId) {
      initialFittedProjectRef.current = architecture.projectId;
      hasUserInteractedRef.current = false;
      lastTargetZoomRef.current = null;

      if (
        viewportCommand &&
        viewportCommand.type === "focus-node" &&
        viewportCommand.nodeId
      ) {
        lastHandledNonceRef.current = viewportCommand.nonce;
        centerNodeInViewport(
          viewportCommand.nodeId,
          viewportCommand.zoomBehavior ?? "preserve",
          0
        );
      } else {
        lastHandledNonceRef.current = viewportCommand?.nonce ?? 0;
        reactFlow.fitView({ padding: 0.08, maxZoom: 1.15, duration: 0 });
      }

      notifyCanvasReady(architecture.projectId);
      return;
    }

    if (!viewportCommand || viewportCommand.nonce === lastHandledNonceRef.current) {
      return;
    }

    lastHandledNonceRef.current = viewportCommand.nonce;

    if (pendingCameraRafRef.current !== null) {
      cancelAnimationFrame(pendingCameraRafRef.current);
      pendingCameraRafRef.current = null;
    }
    const cameraSeq = ++activeCameraSequenceRef.current;

    if (viewportCommand.type === "fit") {
      hasUserInteractedRef.current = false;
      lastTargetZoomRef.current = null;
      pendingCameraRafRef.current = requestAnimationFrame(() => {
        pendingCameraRafRef.current = null;
        if (cameraSeq !== activeCameraSequenceRef.current) return;
        reactFlow.fitView({ padding: 0.08, maxZoom: 1.15, duration });
      });
    } else if (viewportCommand.type === "reset-layout") {
      hasUserInteractedRef.current = false;
      lastTargetZoomRef.current = null;
      pendingCameraRafRef.current = requestAnimationFrame(() => {
        pendingCameraRafRef.current = null;
        if (cameraSeq !== activeCameraSequenceRef.current) return;
        if (
          viewModeRef.current === "walkthrough" &&
          selectedNodeIdRef.current
        ) {
          centerNodeInViewport(
            selectedNodeIdRef.current,
            "preserve",
            duration
          );
        } else {
          reactFlow.fitView({ padding: 0.08, maxZoom: 1.15, duration });
        }
      });
    } else if (
      viewportCommand.type === "focus-node" &&
      viewportCommand.nodeId
    ) {
      centerNodeInViewport(
        viewportCommand.nodeId,
        viewportCommand.zoomBehavior ?? "preserve",
        duration
      );
    }
  }, [
    architecture.projectId,
    centerNodeInViewport,
    nodesInitialized,
    notifyCanvasReady,
    reactFlow,
    viewportCommand,
  ]);

  // Refit overview only on container size changes before the user manually pans/zooms or enters walkthrough
  useEffect(() => {
    const canvas = canvasWrapperRef.current;
    if (!canvas || typeof ResizeObserver === "undefined") return;

    let prevWidth = canvas.clientWidth;
    let prevHeight = canvas.clientHeight;
    let rafId = 0;

    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      const width = Math.round(rect.width);
      const height = Math.round(rect.height);

      if (width === 0 || height === 0) return;
      if (width === prevWidth && height === prevHeight) return;

      prevWidth = width;
      prevHeight = height;

      if (
        nodesInitializedRef.current &&
        initialFittedProjectRef.current === architecture.projectId &&
        !hasUserInteractedRef.current &&
        viewModeRef.current === "overview" &&
        !selectedNodeIdRef.current
      ) {
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          reactFlow.fitView({ padding: 0.08, maxZoom: 1.15, duration: 0 });
        });
      }
    });

    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [architecture.projectId, reactFlow]);

  // Dismiss open node popover on outside click or Escape before overlay Escape
  useEffect(() => {
    if (!popoverState) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (
        target.closest("[data-node-popover]") ||
        target.closest(".react-flow__node") ||
        target.closest(".cursor-orb-root")
      ) {
        return;
      }
      setPopoverState(null);
      selectNode(null, false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (document.querySelector(".voice-assistant-panel")) return;
      event.preventDefault();
      event.stopPropagation();
      setPopoverState(null);
      selectNode(null, false);
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [popoverState, selectNode]);

  const popoverStep =
    popoverState &&
    selectedNodeId === popoverState.nodeId &&
    (!isWalkthroughForThisProject || walkthrough.paused)
      ? nodeById.get(popoverState.nodeId)
      : null;
  const popoverConnections = useMemo(() => {
    if (!popoverState) {
      return { incoming: [], outgoing: [] };
    }
    const incoming = architecture.edges
      .filter((e) => e.target === popoverState.nodeId)
      .map((e) => nodeById.get(e.source))
      .filter((n): n is ArchitectureStep => Boolean(n));

    const outgoing = architecture.edges
      .filter((e) => e.source === popoverState.nodeId)
      .map((e) => nodeById.get(e.target))
      .filter((n): n is ArchitectureStep => Boolean(n));

    return { incoming, outgoing };
  }, [architecture.edges, nodeById, popoverState]);

  const totalSteps = architecture.walkthroughOrder.length;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[100dvh] bg-neutral-50 dark:bg-[#0a0a0a] text-neutral-900 dark:text-neutral-100 overflow-hidden"
    >
      {/* Full-Screen Interactive React Flow Canvas */}
      <div ref={canvasWrapperRef} className="relative w-full h-full">
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={handleNodesChange}
          onNodeClick={(_, node) => handleSelectNode(node.id)}
          onPaneClick={() => {
            if (popoverState) {
              setPopoverState(null);
              selectNode(null, false);
            }
          }}
          onNodeDragStart={() => {
            if (popoverState) {
              setPopoverState(null);
            }
          }}
          onMoveStart={(event) => {
            if (event) {
              hasUserInteractedRef.current = true;
              lastTargetZoomRef.current = null;
              if (popoverState) {
                setPopoverState(null);
              }
            }
          }}
          minZoom={0.35}
          maxZoom={1.85}
          nodesConnectable={false}
          nodesDraggable={true}
          elementsSelectable={true}
          zoomOnScroll={false}
          preventScrolling={false}
          zoomOnPinch={true}
          panOnDrag={true}
          proOptions={{ hideAttribution: true }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={20}
            size={1.25}
            color={isDark ? "#262626" : "#d4d4d4"}
          />
        </ReactFlow>

        {/* Compact Dismissible Floating Popover Near Selected Node */}
        {popoverState && popoverStep && (
          <div
            data-node-popover="true"
            role="dialog"
            aria-label={`${popoverStep.title} component details`}
            style={{
              left: `${popoverState.left}px`,
              top: `${popoverState.top}px`,
            }}
            className="absolute z-30 w-[min(340px,calc(100vw-24px))] max-h-[min(360px,calc(100dvh-110px))] overflow-y-auto rounded-2xl border border-black/15 dark:border-white/20 bg-white dark:bg-[#121212] p-4 text-neutral-900 dark:text-neutral-100 shadow-lg"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                  {KIND_LABELS[popoverStep.kind]}
                </span>
                <h3 className="text-sm sm:text-base font-semibold leading-snug mt-0.5">
                  {popoverStep.title}
                </h3>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    explainNodeViaVoice(architecture.projectId, popoverStep.id)
                  }
                  aria-label={`Explain ${popoverStep.title} aloud`}
                  title="Explain aloud"
                  className="p-1.5 rounded-full border border-black/10 dark:border-white/15 hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors"
                >
                  <FiVolume2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPopoverState(null);
                    selectNode(null, false);
                  }}
                  aria-label="Close component details"
                  className="p-1.5 rounded-full border border-black/10 dark:border-white/15 hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors"
                >
                  <FiX className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
              {popoverStep.explanation}
            </p>

            {popoverStep.technicalDetails && (
              <p className="mt-2 text-[11px] leading-relaxed text-neutral-600 dark:text-neutral-400 border-t border-black/10 dark:border-white/10 pt-2">
                {popoverStep.technicalDetails}
              </p>
            )}

            <div className="mt-2.5 grid grid-cols-1 gap-1.5 text-[11px]">
              <div className="rounded-lg bg-neutral-100/80 dark:bg-white/[0.05] px-2.5 py-1.5">
                <span className="font-mono uppercase text-[10px] text-neutral-500 dark:text-neutral-400 block">
                  In
                </span>
                <span className="text-neutral-800 dark:text-neutral-200">
                  {popoverStep.inputsSummary}
                </span>
              </div>
              <div className="rounded-lg bg-neutral-100/80 dark:bg-white/[0.05] px-2.5 py-1.5">
                <span className="font-mono uppercase text-[10px] text-neutral-500 dark:text-neutral-400 block">
                  Out
                </span>
                <span className="text-neutral-800 dark:text-neutral-200">
                  {popoverStep.outputsSummary}
                </span>
              </div>
            </div>

            {popoverStep.technologies && popoverStep.technologies.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {popoverStep.technologies.map((tech) => (
                  <span
                    key={tech}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border border-black/10 dark:border-white/15 bg-neutral-50 dark:bg-white/[0.06]"
                  >
                    {renderTechIcon(tech)}
                    <span>{tech}</span>
                  </span>
                ))}
              </div>
            )}

            {(popoverConnections.incoming.length > 0 ||
              popoverConnections.outgoing.length > 0) && (
              <div className="mt-2.5 pt-2 border-t border-black/10 dark:border-white/10 flex flex-wrap gap-1">
                {popoverConnections.incoming.map((src) => (
                  <button
                    key={`in-${src.id}`}
                    type="button"
                    onClick={() => openNodeWithPopover(src.id, true)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] bg-neutral-100 hover:bg-neutral-200 dark:bg-white/[0.07] dark:hover:bg-white/15 transition-colors"
                  >
                    <span>From: {src.title}</span>
                  </button>
                ))}
                {popoverConnections.outgoing.map((tgt) => (
                  <button
                    key={`out-${tgt.id}`}
                    type="button"
                    onClick={() => openNodeWithPopover(tgt.id, true)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] bg-neutral-100 hover:bg-neutral-200 dark:bg-white/[0.07] dark:hover:bg-white/15 transition-colors"
                  >
                    <span>{tgt.title}</span>
                    <FiArrowRight className="w-3 h-3 opacity-60" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Top-Right X Close Control */}
      <button
        type="button"
        onClick={() => closeArchitecture(true)}
        aria-label={`Close ${architecture.title} architecture explorer`}
        title="Close (Esc)"
        className="absolute top-4 right-4 z-20 inline-flex items-center justify-center w-10 h-10 rounded-full border border-black/15 dark:border-white/20 bg-white/95 dark:bg-[#141414]/95 text-neutral-900 dark:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
      >
        <FiX className="w-4 h-4" aria-hidden="true" />
      </button>

      {/* Floating Bottom-Left Essential Controls */}
      <div
        role="toolbar"
        aria-label="Architecture diagram controls"
        className="absolute bottom-16 left-3 sm:bottom-5 sm:left-4 z-20 flex flex-wrap items-center gap-1 rounded-full border border-black/15 dark:border-white/20 bg-white/95 dark:bg-[#141414]/95 px-2 py-1 text-neutral-900 dark:text-neutral-100"
      >
        <button
          type="button"
          onClick={() => {
            hasUserInteractedRef.current = true;
            lastTargetZoomRef.current = null;
            reactFlow.zoomIn({
              duration: prefersReducedMotion ? 0 : 200,
            });
          }}
          aria-label="Zoom in architecture diagram"
          title="Zoom in"
          className="p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors"
        >
          <FiZoomIn className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => {
            hasUserInteractedRef.current = true;
            lastTargetZoomRef.current = null;
            reactFlow.zoomOut({
              duration: prefersReducedMotion ? 0 : 200,
            });
          }}
          aria-label="Zoom out architecture diagram"
          title="Zoom out"
          className="p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors"
        >
          <FiZoomOut className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => {
            setPopoverState(null);
            if (isWalkthroughForThisProject) {
              hasUserInteractedRef.current = false;
              returnToOverview();
            } else {
              startWalkthrough(architecture.projectId);
            }
          }}
          aria-pressed={isWalkthroughForThisProject}
          aria-label={
            isWalkthroughForThisProject
              ? "Fit View (Return to Overview)"
              : "Compass (Guided Walkthrough)"
          }
          title={
            isWalkthroughForThisProject
              ? "Fit View"
              : "Compass"
          }
          className={`p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full transition-colors ${
            isWalkthroughForThisProject
              ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
              : "hover:bg-neutral-100 dark:hover:bg-white/10"
          }`}
        >
          {isWalkthroughForThisProject ? (
            <FiMaximize2 className="w-4 h-4" aria-hidden="true" />
          ) : (
            <FiCompass className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            hasUserInteractedRef.current = false;
            lastTargetZoomRef.current = null;
            setPopoverState(null);
            requestResetLayout();
          }}
          aria-label="Reset view"
          title="Reset"
          className="p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors"
        >
          <FiRefreshCw className="w-4 h-4" aria-hidden="true" />
        </button>

        {isWalkthroughForThisProject && totalSteps > 0 && (
          <>
            <span
              className="w-px h-4 bg-black/15 dark:bg-white/15 mx-0.5"
              aria-hidden="true"
            />

            <button
              type="button"
              onClick={() => {
                setPopoverState(null);
                previousWalkthroughStep(true);
              }}
              disabled={walkthrough.stepIndex <= 0}
              aria-label="Previous architecture node"
              title="Previous"
              className="p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-white/10 disabled:opacity-35 disabled:pointer-events-none transition-colors"
            >
              <FiSkipBack className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={walkthrough.paused ? resumeWalkthrough : pauseWalkthrough}
              aria-pressed={!walkthrough.paused}
              aria-label={
                walkthrough.paused ? "Play walkthrough" : "Pause walkthrough"
              }
              title={walkthrough.paused ? "Play" : "Pause"}
              className="p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 transition-colors"
            >
              {walkthrough.paused ? (
                <FiPlay className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <FiPause className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setPopoverState(null);
                nextWalkthroughStep(true);
              }}
              disabled={walkthrough.stepIndex >= totalSteps - 1}
              aria-label="Next architecture node"
              title="Next"
              className="p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-white/10 disabled:opacity-35 disabled:pointer-events-none transition-colors"
            >
              <FiSkipForward className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {/* Floating Bottom-Centre Hide Architecture Button */}
      <button
        type="button"
        onClick={() => closeArchitecture(true)}
        aria-label="Hide architecture and return to portfolio"
        className="absolute bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-2 px-4 sm:px-5 py-2 min-h-[38px] rounded-full text-xs sm:text-sm font-medium border border-black/15 dark:border-white/20 bg-white/95 dark:bg-[#141414]/95 text-neutral-900 dark:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
      >
        <FiChevronDown className="w-4 h-4" aria-hidden="true" />
        <span>Hide Architecture</span>
      </button>
    </div>
  );
}

export default function ProjectArchitectureView({
  architecture,
}: {
  architecture: ProjectArchitecture;
}) {
  return (
    <ReactFlowProvider key={architecture.projectId}>
      <ProjectArchitectureInner architecture={architecture} />
    </ReactFlowProvider>
  );
}
