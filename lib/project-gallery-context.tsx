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
import { projectsData } from "@/data/projects";

export type GalleryScrollHandler = (
  projectIdOrIndex: string | number,
  options?: { instant?: boolean }
) => boolean;

interface ProjectGalleryContextValue {
  activeProjectId: string;
  activeProjectIndex: number;
  isGalleryInView: boolean;
  totalProjects: number;
  registerScrollController: (handler: GalleryScrollHandler | null) => void;
  scrollToProject: (
    projectIdOrIndex: string | number,
    options?: { instant?: boolean }
  ) => boolean;
  stepProject: (delta: 1 | -1, options?: { instant?: boolean }) => boolean;
  notifyGalleryState: (projectId: string, index: number, inView: boolean) => void;
}

const ProjectGalleryContext =
  createContext<ProjectGalleryContextValue | null>(null);

export function ProjectGalleryProvider({
  children,
}: {
  children: ReactNode;
}) {
  const defaultId = projectsData[0]?.id ?? "";
  const [activeProjectId, setActiveProjectId] = useState<string>(defaultId);
  const [activeProjectIndex, setActiveProjectIndex] = useState<number>(0);
  const [isGalleryInView, setIsGalleryInView] = useState<boolean>(false);

  const scrollHandlerRef = useRef<GalleryScrollHandler | null>(null);
  const activeIndexRef = useRef<number>(0);

  const registerScrollController = useCallback(
    (handler: GalleryScrollHandler | null) => {
      scrollHandlerRef.current = handler;
    },
    []
  );

  const scrollToProject = useCallback(
    (
      projectIdOrIndex: string | number,
      options?: { instant?: boolean }
    ): boolean => {
      if (scrollHandlerRef.current) {
        return scrollHandlerRef.current(projectIdOrIndex, options);
      }
      const targetIndex =
        typeof projectIdOrIndex === "number"
          ? projectIdOrIndex
          : projectsData.findIndex((p) => p.id === projectIdOrIndex);
      if (targetIndex < 0 || targetIndex >= projectsData.length) return false;
      const el = document.getElementById(projectsData[targetIndex].id);
      if (!el) return false;
      el.scrollIntoView({
        behavior: options?.instant ? "instant" : "smooth",
        block: "start",
      });
      return true;
    },
    []
  );

  const stepProject = useCallback(
    (delta: 1 | -1, options?: { instant?: boolean }): boolean => {
      const nextIndex = activeIndexRef.current + delta;
      if (nextIndex < 0 || nextIndex >= projectsData.length) {
        return false;
      }
      return scrollToProject(nextIndex, options);
    },
    [scrollToProject]
  );

  const notifyGalleryState = useCallback(
    (projectId: string, index: number, inView: boolean) => {
      activeIndexRef.current = index;
      setActiveProjectId((prev) => (prev === projectId ? prev : projectId));
      setActiveProjectIndex((prev) => (prev === index ? prev : index));
      setIsGalleryInView((prev) => (prev === inView ? prev : inView));
    },
    []
  );

  const value = useMemo<ProjectGalleryContextValue>(
    () => ({
      activeProjectId,
      activeProjectIndex,
      isGalleryInView,
      totalProjects: projectsData.length,
      registerScrollController,
      scrollToProject,
      stepProject,
      notifyGalleryState,
    }),
    [
      activeProjectId,
      activeProjectIndex,
      isGalleryInView,
      notifyGalleryState,
      registerScrollController,
      scrollToProject,
      stepProject,
    ]
  );

  return (
    <ProjectGalleryContext.Provider value={value}>
      {children}
    </ProjectGalleryContext.Provider>
  );
}

export function useProjectGallery(): ProjectGalleryContextValue {
  const ctx = useContext(ProjectGalleryContext);
  if (!ctx) {
    throw new Error(
      "useProjectGallery must be used inside ProjectGalleryProvider"
    );
  }
  return ctx;
}
