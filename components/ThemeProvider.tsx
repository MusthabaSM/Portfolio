"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import { MotionConfig } from "framer-motion";
import { ReactNode } from "react";
import { ProjectArchitectureProvider } from "@/lib/project-architecture-context";
import { ProjectGalleryProvider } from "@/lib/project-gallery-context";
import { ContactCardProvider } from "@/lib/contact-card-context";

export default function ThemeProvider({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      disableTransitionOnChange
    >
      <MotionConfig reducedMotion="user">
        <ProjectGalleryProvider>
          <ProjectArchitectureProvider>
            <ContactCardProvider>{children}</ContactCardProvider>
          </ProjectArchitectureProvider>
        </ProjectGalleryProvider>
      </MotionConfig>
    </NextThemesProvider>
  );
}
