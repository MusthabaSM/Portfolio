import { projectsData } from "@/data/projects";
import { skillCategories } from "@/data/skills";
import { certificationEntries, journeyEntries } from "@/data/journey";
import {
  getProjectArchitecture,
  PROJECT_ARCHITECTURES,
  type ArchitectureStep,
} from "@/data/project-architectures";
import {
  getKnowledgeTopic,
  KNOWLEDGE_TOPICS,
  type KnowledgeTopic,
} from "@/data/portfolio-knowledge";

export type NavSectionId =
  | "top"
  | "projects"
  | "skills"
  | "about"
  | "journey"
  | "contact";

export interface NavigationTarget {
  id: string;
  title: string;
  parentId?: string;
  navSectionId: NavSectionId;
  level: "section" | "subsection" | "item";
  aliases: string[];
  keywords: string[];
  response: string;
  scrollBlock: "start" | "center";
}

export interface SessionNavigationContext {
  lastTargetId: string | null;
  history: string[];
  activeGalleryProjectId?: string | null;
}

export interface ConversationContext {
  activeTopicId: string | null;
  previousTopicIds: string[];
  lastIntent: string | null;
  lastQuestion: string | null;
  lastResponse: string | null;
  lastNavigationTarget: string | null;
  activeGalleryProjectId?: string | null;
  activeArchitectureProjectId?: string | null;
  activeArchitectureNodeId?: string | null;
}

export type ArchitectureNodeAspect =
  | "overview"
  | "technologies"
  | "inputs"
  | "outputs"
  | "why"
  | "detail";

export type AssistantIntent =
  | { type: "navigate"; target: NavigationTarget }
  | { type: "open-architecture"; projectId: string }
  | { type: "close-architecture" }
  | {
      type: "explain-architecture-node";
      projectId: string;
      nodeId: string;
      aspect?: ArchitectureNodeAspect;
    }
  | { type: "architecture-walkthrough"; projectId: string }
  | { type: "architecture-next-step" }
  | { type: "architecture-previous-step" }
  | { type: "architecture-return-overview"; silent?: boolean }
  | { type: "reset-architecture-view" }
  | { type: "contact-card"; side: "front" | "back" | "toggle"; speakLinks?: boolean }
  | { type: "introduce"; subject: "assistant" | "owner" }
  | { type: "explain"; topicId: string; shouldNavigate?: boolean }
  | { type: "summarize"; topicId: string; shouldNavigate?: boolean }
  | { type: "technologies"; topicId?: string; shouldNavigate?: boolean }
  | { type: "features"; topicId?: string }
  | { type: "architecture"; topicId?: string }
  | { type: "implementation"; topicId?: string }
  | { type: "problem"; topicId?: string }
  | { type: "results"; topicId?: string }
  | { type: "challenges"; topicId?: string }
  | { type: "hackathon"; topicId?: string }
  | { type: "simulation"; topicId?: string }
  | { type: "compare"; topicIds: string[] }
  | { type: "follow-up" }
  | { type: "repeat" }
  | { type: "clarify"; message: string }
  | { type: "theme"; value: "light" | "dark" }
  | { type: "scroll"; direction: "up" | "down" | "top" | "bottom" }
  | { type: "history_back" }
  | { type: "help" }
  | { type: "stop" }
  | { type: "cancel" }
  | { type: "unknown" };

export const ALLOWED_ROUTES: Readonly<Record<string, string>> = {};

const COMMON_SPEECH_CORRECTIONS: ReadonlyArray<[RegExp, string]> = [
  [/\bmustafa\b|\bmusthafa\b|\bmustaba\b/g, "musthaba"],
  [/\btext stack\b|\btech stacks\b/g, "tech stack"],
  [/\bget hub\b/g, "github"],
  [/\blinked in\b/g, "linkedin"],
  [/\be mail\b/g, "email"],
  [/\bdark mood\b/g, "dark mode"],
  [/\blight mood\b/g, "light mode"],
  [/\bcarrier\b/g, "career"],
  [/\bprojex\b/g, "projects"],
  [/\breact\s*js\b/g, "react"],
  [/\bnext\s*js\b/g, "nextjs"],
  [/\bnode\s*js\b/g, "nodejs"],
  [/\bfast\s*api\b/g, "fastapi"],
  [/\bspring\s*boot\b/g, "spring boot"],
  [/\bpostgres\b/g, "postgresql"],
  [/\bhacker\s*rank\b/g, "hackerrank"],
  [/\bb\s*tech\b/g, "btech"],
  [/\bscrolls?\s+down\b/g, "scroll down"],
  [/\bscrolls?\s+up\b/g, "scroll up"],
  [/\bwisper\b|\bwhisper\s+flow\b/g, "wispr flow"],
  [/\b100\s*meters\b|\bhundred meters\b|\bhundred metres\b/g, "100 metres"],
  [/\bpost\s*gis\b/g, "postgis"],
  [/\bmap\s*libre\b/g, "maplibre"],
  [/\bdelivery\s+voice\b/g, "deliveryvoice"],
];

export function normalizeSpokenText(raw: string): string {
  let text = raw
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  for (const [pattern, replacement] of COMMON_SPEECH_CORRECTIONS) {
    text = text.replace(pattern, replacement);
  }

  return text.replace(/\s+/g, " ").trim();
}

const CORE_TARGETS: NavigationTarget[] = [
  {
    id: "top",
    title: "Zero to Infinity Introduction",
    navSectionId: "top",
    level: "section",
    aliases: [
      "home",
      "beginning",
      "introduction",
      "intro",
      "zero to infinity",
      "start",
      "go home",
      "take me home",
      "go to the beginning",
    ],
    keywords: ["home", "beginning", "intro", "introduction", "start"],
    response: "Back to top.",
    scrollBlock: "start",
  },
  {
    id: "hero",
    title: "Hero Introduction",
    parentId: "top",
    navSectionId: "top",
    level: "subsection",
    aliases: ["hero", "hero section", "main heading", "laptop"],
    keywords: ["hero", "laptop", "banner"],
    response: "Here's the introduction.",
    scrollBlock: "start",
  },
  {
    id: "resume-download",
    title: "Download CV",
    parentId: "hero",
    navSectionId: "top",
    level: "item",
    aliases: [
      "resume",
      "cv",
      "download cv",
      "download resume",
      "where can i download your resume",
      "where is your resume",
    ],
    keywords: ["resume", "cv", "pdf", "download"],
    response: "Here's his CV.",
    scrollBlock: "center",
  },
  {
    id: "projects",
    title: "Selected Projects",
    navSectionId: "projects",
    level: "section",
    aliases: [
      "projects",
      "selected projects",
      "your projects",
      "his projects",
      "portfolio projects",
      "what have you built",
      "your work",
      "applications",
    ],
    keywords: ["projects", "project", "work", "built", "applications", "apps"],
    response: "Showing his projects.",
    scrollBlock: "start",
  },
  {
    id: "other-explorations",
    title: "Other Explorations",
    parentId: "projects",
    navSectionId: "projects",
    level: "subsection",
    aliases: [
      "other explorations",
      "secondary projects",
      "other projects",
      "more projects",
    ],
    keywords: ["explorations", "secondary", "other"],
    response: "Showing other explorations.",
    scrollBlock: "start",
  },
  {
    id: "skills",
    title: "Core Technologies",
    navSectionId: "skills",
    level: "section",
    aliases: [
      "skills",
      "core technologies",
      "tech stack",
      "your skills",
      "his skills",
      "technologies",
    ],
    keywords: ["skills", "skill", "technologies", "technology", "stack"],
    response: "Here are his skills.",
    scrollBlock: "start",
  },
  {
    id: "about",
    title: "About Me",
    navSectionId: "about",
    level: "section",
    aliases: ["about", "about me", "about section", "bio"],
    keywords: ["about", "bio"],
    response: "Here's the About section.",
    scrollBlock: "start",
  },
  {
    id: "about-bio",
    title: "Engineering Background",
    parentId: "about",
    navSectionId: "about",
    level: "subsection",
    aliases: [
      "engineering background",
      "your background",
      "his background",
      "background",
      "software background",
    ],
    keywords: ["background", "bio", "profile", "overview"],
    response: "Here's his background.",
    scrollBlock: "center",
  },
  {
    id: "journey",
    title: "Professional Journey",
    navSectionId: "journey",
    level: "section",
    aliases: [
      "journey",
      "professional journey",
      "your journey",
      "his journey",
      "career",
      "timeline",
    ],
    keywords: ["journey", "career", "timeline", "credentials"],
    response: "Here's his journey.",
    scrollBlock: "start",
  },
  {
    id: "experience",
    title: "Experience",
    parentId: "journey",
    navSectionId: "journey",
    level: "subsection",
    aliases: ["experience", "work experience", "industry experience"],
    keywords: ["experience", "work", "industry"],
    response: "Showing his experience.",
    scrollBlock: "center",
  },
  {
    id: "research",
    title: "Research",
    parentId: "journey",
    navSectionId: "journey",
    level: "subsection",
    aliases: ["research", "academic research", "publications"],
    keywords: ["research", "publications", "conference"],
    response: "Here's his research.",
    scrollBlock: "center",
  },
  {
    id: "education",
    title: "Education",
    parentId: "journey",
    navSectionId: "journey",
    level: "subsection",
    aliases: [
      "education",
      "educational background",
      "academic background",
      "your education",
      "his education",
    ],
    keywords: ["education", "academic", "schooling"],
    response: "Here's his education.",
    scrollBlock: "center",
  },
  {
    id: "certifications",
    title: "Certifications & Simulations",
    parentId: "journey",
    navSectionId: "journey",
    level: "subsection",
    aliases: [
      "certifications",
      "certificates",
      "your certifications",
      "his certifications",
      "simulations",
      "achievements",
      "credentials",
    ],
    keywords: ["certifications", "certificates", "certificate", "simulations", "achievements"],
    response: "Showing his certifications.",
    scrollBlock: "start",
  },
  {
    id: "contact",
    title: "Contact",
    navSectionId: "contact",
    level: "section",
    aliases: [
      "contact",
      "contact details",
      "contact information",
      "get in touch",
      "business card",
      "developer card",
      "digital business card",
      "identity card",
      "contact card",
    ],
    keywords: ["contact", "reach", "hire", "message", "connect", "card"],
    response: "Here's how to reach him.",
    scrollBlock: "start",
  },
  {
    id: "contact-email",
    title: "Email",
    parentId: "contact",
    navSectionId: "contact",
    level: "item",
    aliases: ["email", "email address", "your email", "his email", "mail", "send email"],
    keywords: ["email", "mail", "gmail"],
    response: "His email is smmusthaba04@gmail.com.",
    scrollBlock: "center",
  },
  {
    id: "contact-github",
    title: "GitHub",
    parentId: "contact",
    navSectionId: "contact",
    level: "item",
    aliases: ["github", "your github", "his github", "github profile", "github link"],
    keywords: ["github", "repositories", "profile"],
    response: "Here's his GitHub.",
    scrollBlock: "center",
  },
  {
    id: "contact-linkedin",
    title: "LinkedIn",
    parentId: "contact",
    navSectionId: "contact",
    level: "item",
    aliases: ["linkedin", "your linkedin", "his linkedin", "linkedin profile", "linkedin link"],
    keywords: ["linkedin"],
    response: "Here's his LinkedIn.",
    scrollBlock: "center",
  },
];

const PROJECT_TARGETS: NavigationTarget[] = projectsData.map((project) => ({
  id: project.id,
  title: project.name,
  parentId: project.tier === "secondary" ? "other-explorations" : "projects",
  navSectionId: "projects",
  level: "item",
  aliases: [
    normalizeSpokenText(project.name),
    ...(project.aliases ?? []).map(normalizeSpokenText),
  ],
  keywords: [
    ...(project.keywords ?? []),
    ...project.tech.map((t) => normalizeSpokenText(t)),
  ],
  response: project.spokenResponse ?? `Here's ${project.name}.`,
  scrollBlock: "center",
}));

const SKILL_CATEGORY_TARGETS: NavigationTarget[] = skillCategories.map(
  (category) => ({
    id: category.id,
    title: category.title,
    parentId: "skills",
    navSectionId: "skills",
    level: "subsection",
    aliases: [
      normalizeSpokenText(category.title),
      ...(category.aliases ?? []).map(normalizeSpokenText),
    ],
    keywords: category.keywords ?? [],
    response: category.spokenResponse ?? `Here are his ${category.title} skills.`,
    scrollBlock: "center",
  })
);

const SKILL_ITEM_TARGETS: NavigationTarget[] = skillCategories.flatMap(
  (category) =>
    category.skills.map((skill) => {
      const normalizedName = normalizeSpokenText(skill.name);
      return {
        id: skill.id,
        title: skill.name,
        parentId: category.id,
        navSectionId: "skills",
        level: "item",
        aliases: [
          normalizedName,
          ...(skill.aliases ?? []).map(normalizeSpokenText),
        ],
        keywords: [
          normalizedName,
          ...(skill.aliases ?? []).map(normalizeSpokenText),
          ...(category.keywords ?? []),
        ],
        response: `Yes, he works with ${skill.name}.`,
        scrollBlock: "center",
      };
    })
);

const JOURNEY_ITEM_TARGETS: NavigationTarget[] = [
  ...journeyEntries,
  ...certificationEntries,
].map((entry) => ({
  id: entry.id,
  title: entry.title,
  parentId: entry.parentId,
  navSectionId: "journey",
  level: "item",
  aliases: [
    normalizeSpokenText(entry.title),
    ...(entry.aliases ?? []).map(normalizeSpokenText),
  ],
  keywords: [
    ...(entry.keywords ?? []),
    normalizeSpokenText(entry.organization),
  ],
  response: entry.spokenResponse ?? `Here's ${entry.title}.`,
  scrollBlock: "center",
}));

export const NAVIGATION_TARGETS: ReadonlyArray<NavigationTarget> = [
  ...CORE_TARGETS,
  ...PROJECT_TARGETS,
  ...SKILL_CATEGORY_TARGETS,
  ...SKILL_ITEM_TARGETS,
  ...JOURNEY_ITEM_TARGETS,
];

const TARGET_MAP: ReadonlyMap<string, NavigationTarget> = new Map(
  NAVIGATION_TARGETS.map((target) => [target.id, target])
);

export function getNavigationTarget(id: string): NavigationTarget | undefined {
  return TARGET_MAP.get(id);
}

const ORDERED_PROJECTS = projectsData.map((p) => p.id);
const ORDERED_CERTIFICATES = certificationEntries.map((c) => c.id);
const ORDERED_SKILL_CATEGORIES = skillCategories.map((c) => c.id);
const ORDERED_JOURNEY_ITEMS = journeyEntries.map((j) => j.id);
const ORDERED_CONTACTS = ["contact-email", "contact-github", "contact-linkedin"];

const NEGATION_PATTERN = /\b(dont|do not|didnt|never|not|avoid|except|skip)\b/;

function levenshtein1(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let diffs = 0;
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
    } else {
      diffs += 1;
      if (diffs > 1) return false;
      if (a.length > b.length) i += 1;
      else if (b.length > a.length) j += 1;
      else {
        i += 1;
        j += 1;
      }
    }
  }
  if (i < a.length || j < b.length) diffs += 1;
  return diffs <= 1;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsWholePhrase(haystack: string, phrase: string): boolean {
  if (!phrase) return false;
  return new RegExp(`\\b${escapeRegex(phrase)}\\b`).test(haystack);
}

const PROJECT_CONTEXT_WORDS =
  /\b(project|projects|app|application|applications|built|system|predictor|delivery|navigation|deliveryvoice|voting|loan)\b/;
const SKILL_CONTEXT_WORDS =
  /\b(skill|skills|technology|technologies|tech|stack|language|languages|framework|frameworks|database|databases|know|use)\b/;
const CONTACT_CONTEXT_WORDS =
  /\b(contact|reach|profile|email|linkedin|github|hire|message)\b/;

function resolveContextualFollowUp(
  normalized: string,
  navCtx?: SessionNavigationContext
): AssistantIntent | null {
  const lastTarget = navCtx?.lastTargetId
    ? getNavigationTarget(navCtx.lastTargetId)
    : undefined;

  if (normalized === "go back" || normalized === "back") {
    if (navCtx && navCtx.history.length > 1) {
      return { type: "history_back" };
    }
    return {
      type: "clarify",
      message: "No previous destination yet.",
    };
  }

  if (
    /\b(back to the section|back to section|go up a level|parent section)\b/.test(
      normalized
    )
  ) {
    if (lastTarget?.parentId) {
      const parent = getNavigationTarget(lastTarget.parentId);
      if (parent) return { type: "navigate", target: parent };
    }
    if (lastTarget) {
      const section = getNavigationTarget(lastTarget.navSectionId);
      if (section && section.id !== lastTarget.id) {
        return { type: "navigate", target: section };
      }
    }
    return {
      type: "clarify",
      message: "Which section should I open?",
    };
  }

  const stepTarget = (
    list: string[],
    direction: 1 | -1,
    label: string
  ): AssistantIntent => {
    const contextId =
      list === ORDERED_PROJECTS ? navCtx?.activeGalleryProjectId ?? null : null;
    const effectiveId =
      lastTarget && list.includes(lastTarget.id) ? lastTarget.id : contextId;
    const currentIdx = effectiveId ? list.indexOf(effectiveId) : -1;
    const nextIdx =
      currentIdx === -1
        ? direction === 1
          ? 0
          : list.length - 1
        : currentIdx + direction;

    if (nextIdx < 0) {
      return { type: "clarify", message: `Already at the first ${label}.` };
    }
    if (nextIdx >= list.length) {
      return { type: "clarify", message: `Already at the last ${label}.` };
    }
    const next = getNavigationTarget(list[nextIdx]);
    return next ? { type: "navigate", target: next } : { type: "unknown" };
  };

  if (/\bnext project\b/.test(normalized)) return stepTarget(ORDERED_PROJECTS, 1, "project");
  if (/\bprevious project\b/.test(normalized)) return stepTarget(ORDERED_PROJECTS, -1, "project");
  if (/\bnext certificate\b|\bnext certification\b/.test(normalized)) {
    return stepTarget(ORDERED_CERTIFICATES, 1, "certificate");
  }
  if (/\bprevious certificate\b|\bprevious certification\b/.test(normalized)) {
    return stepTarget(ORDERED_CERTIFICATES, -1, "certificate");
  }
  if (/\bnext skill\b|\bnext category\b/.test(normalized)) {
    return stepTarget(ORDERED_SKILL_CATEGORIES, 1, "skill category");
  }
  if (/\bprevious skill\b|\bprevious category\b/.test(normalized)) {
    return stepTarget(ORDERED_SKILL_CATEGORIES, -1, "skill category");
  }

  const getActiveList = (): { list: string[]; label: string } | null => {
    if (!lastTarget) return null;
    if (lastTarget.navSectionId === "projects") {
      return { list: ORDERED_PROJECTS, label: "project" };
    }
    if (
      lastTarget.id === "certifications" ||
      lastTarget.parentId === "certifications"
    ) {
      return { list: ORDERED_CERTIFICATES, label: "certificate" };
    }
    if (lastTarget.navSectionId === "skills") {
      return { list: ORDERED_SKILL_CATEGORIES, label: "skill category" };
    }
    if (lastTarget.navSectionId === "journey") {
      return { list: ORDERED_JOURNEY_ITEMS, label: "journey entry" };
    }
    if (lastTarget.navSectionId === "contact") {
      return { list: ORDERED_CONTACTS, label: "contact option" };
    }
    return null;
  };

  if (normalized === "next" || normalized === "next one") {
    const active = getActiveList();
    return active
      ? stepTarget(active.list, 1, active.label)
      : { type: "clarify", message: "Say next project or certificate." };
  }

  if (normalized === "previous" || normalized === "previous one" || normalized === "the previous one") {
    const active = getActiveList();
    return active
      ? stepTarget(active.list, -1, active.label)
      : { type: "clarify", message: "Say previous project or certificate." };
  }

  const ordinalMatch = normalized.match(/\b(first|second|third|fourth|last)\b(\s+one)?$/);
  if (
    ordinalMatch &&
    (normalized.includes("one") ||
      normalized.startsWith("the ") ||
      normalized === ordinalMatch[1])
  ) {
    const active = getActiveList();
    if (!active) {
      return {
        type: "clarify",
        message: "Projects, skills, or certifications?",
      };
    }
    const word = ordinalMatch[1];
    const index =
      word === "first"
        ? 0
        : word === "second"
        ? 1
        : word === "third"
        ? 2
        : word === "fourth"
        ? 3
        : active.list.length - 1;
    const targetId = active.list[index];
    const target = targetId ? getNavigationTarget(targetId) : undefined;
    return target
      ? { type: "navigate", target }
      : { type: "clarify", message: `There isn't a ${word} ${active.label} here.` };
  }

  const descriptorMatch = normalized.match(/^(?:the|that)\s+(.+?)\s+one$/);
  if (descriptorMatch) {
    const descriptor = descriptorMatch[1].trim();
    if (!lastTarget) {
      return {
        type: "clarify",
        message: `Which section is "${descriptor}" in—projects, skills, or certifications?`,
      };
    }
    const scopedPool = NAVIGATION_TARGETS.filter(
      (t) => t.navSectionId === lastTarget.navSectionId && t.level === "item"
    );
    const ranked = scoreNavigationPool(descriptor, scopedPool, navCtx);
    if (ranked.length > 0 && ranked[0].score >= 20) {
      return { type: "navigate", target: ranked[0].target };
    }
    return {
      type: "clarify",
      message: `I couldn't find a match for "${descriptor}" in ${lastTarget.title}.`,
    };
  }

  return null;
}

function scoreNavigationPool(
  normalized: string,
  pool: ReadonlyArray<NavigationTarget>,
  navCtx?: SessionNavigationContext
): Array<{ target: NavigationTarget; score: number }> {
  const words = normalized.split(" ").filter((w) => w.length >= 2);
  const hasProjectCue = PROJECT_CONTEXT_WORDS.test(normalized);
  const hasSkillCue = SKILL_CONTEXT_WORDS.test(normalized);
  const hasContactCue = CONTACT_CONTEXT_WORDS.test(normalized);

  const lastNavSection = navCtx?.lastTargetId
    ? getNavigationTarget(navCtx.lastTargetId)?.navSectionId
    : undefined;

  const scored: Array<{ target: NavigationTarget; score: number }> = [];

  for (const target of pool) {
    let score = 0;

    for (const alias of target.aliases) {
      if (!alias) continue;
      if (normalized === alias) {
        score = Math.max(score, 130);
      } else if (containsWholePhrase(normalized, alias)) {
        const wordCount = alias.split(" ").length;
        score = Math.max(score, wordCount > 1 ? 75 + wordCount * 12 : 46);
      }
    }

    let keywordHits = 0;
    for (const kw of target.keywords) {
      if (kw && containsWholePhrase(normalized, kw)) keywordHits += 1;
    }
    if (keywordHits > 0) score += keywordHits * 22;

    if (score === 0) {
      for (const word of words) {
        if (word.length < 5) continue;
        const candidates = [...target.aliases, ...target.keywords].filter(
          (c) => !c.includes(" ") && c.length >= 5
        );
        if (candidates.some((cand) => levenshtein1(word, cand))) {
          score = Math.max(score, 26);
        }
      }
    }

    if (score === 0) continue;

    if (target.level === "item") score += 14;
    else if (target.level === "subsection") score += 7;

    if (hasProjectCue) {
      if (target.navSectionId === "projects") score += 26;
      else if (target.navSectionId === "skills") score -= 18;
    }
    if (hasSkillCue) {
      if (target.navSectionId === "skills") score += 26;
      else if (target.navSectionId === "projects") score -= 14;
    }
    if (hasContactCue && target.navSectionId === "contact") {
      score += 24;
    }
    if (lastNavSection && target.navSectionId === lastNavSection) {
      score += 10;
    }

    scored.push({ target, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored;
}

function scoreKnowledgeTopics(
  normalized: string,
  convCtx?: ConversationContext
): Array<{ topic: KnowledgeTopic; score: number }> {
  const words = normalized.split(" ").filter((w) => w.length >= 2);
  const hasProjectCue = PROJECT_CONTEXT_WORDS.test(normalized);
  const hasSkillCue = SKILL_CONTEXT_WORDS.test(normalized);
  const hasContactCue = CONTACT_CONTEXT_WORDS.test(normalized);

  const scored: Array<{ topic: KnowledgeTopic; score: number }> = [];

  for (const topic of KNOWLEDGE_TOPICS) {
    let score = 0;

    for (const alias of topic.aliases) {
      const normAlias = normalizeSpokenText(alias);
      if (!normAlias) continue;
      if (normalized === normAlias) {
        score = Math.max(score, 135);
      } else if (containsWholePhrase(normalized, normAlias)) {
        const wordCount = normAlias.split(" ").length;
        score = Math.max(score, wordCount > 1 ? 80 + wordCount * 12 : 48);
      }
    }

    let kwHits = 0;
    for (const kw of topic.keywords) {
      const normKw = normalizeSpokenText(kw);
      if (normKw && containsWholePhrase(normalized, normKw)) {
        kwHits += 1;
      }
    }
    if (kwHits > 0) score += kwHits * 22;

    if (score === 0) {
      for (const word of words) {
        if (word.length < 5) continue;
        const candidates = [...topic.aliases, ...topic.keywords]
          .map(normalizeSpokenText)
          .filter((c) => !c.includes(" ") && c.length >= 5);
        if (candidates.some((cand) => levenshtein1(word, cand))) {
          score = Math.max(score, 26);
        }
      }
    }

    if (score === 0) continue;

    if (hasProjectCue) {
      if (topic.category === "project") score += 26;
      else if (topic.category === "skill") score -= 18;
    }
    if (hasSkillCue) {
      if (topic.category === "skill") score += 26;
      else if (topic.category === "project") score -= 14;
    }
    if (hasContactCue && topic.category === "contact") {
      score += 24;
    }

    // Prefer specific projects over general overview when project identifiers match
    if (
      topic.category === "project" &&
      topic.id !== "projects-overview" &&
      kwHits > 0
    ) {
      score += 12;
    }

    if (convCtx?.activeTopicId && topic.id === convCtx.activeTopicId) {
      score += 8;
    }

    scored.push({ topic, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored;
}

const NON_NAV_PATTERNS: ReadonlyArray<{
  patterns: RegExp[];
  intent: AssistantIntent;
}> = [
  {
    patterns: [
      /\bstop speaking\b/,
      /\bstop talking\b/,
      /\bshut up\b/,
      /\bbe quiet\b/,
      /\bmute\b/,
      /\bsilence\b/,
    ],
    intent: { type: "stop" },
  },
  {
    patterns: [
      /\bcancel\b/,
      /\bnever\s?mind\b/,
      /\bstop listening\b/,
      /\bdismiss\b/,
      /\bclose\b/,
    ],
    intent: { type: "cancel" },
  },
  {
    patterns: [
      /\brepeat\b/,
      /\bsay that again\b/,
      /\brepeat that\b/,
      /\bwhat did you say\b/,
      /\bpardon\b/,
    ],
    intent: { type: "repeat" },
  },
  {
    patterns: [
      /\bwhat can you do\b/,
      /\bwhat do you do\b/,
      /\bhow do you work\b/,
      /\bhelp\b/,
      /\bcommands\b/,
    ],
    intent: { type: "help" },
  },
  {
    patterns: [
      /\bdark mode\b/,
      /\bdark theme\b/,
      /\bnight mode\b/,
      /\bswitch to dark\b/,
      /\bturn on dark\b/,
      /\benable dark\b/,
      /\bmake it dark\b/,
    ],
    intent: { type: "theme", value: "dark" },
  },
  {
    patterns: [
      /\blight mode\b/,
      /\blight theme\b/,
      /\bday mode\b/,
      /\bswitch to light\b/,
      /\bturn on light\b/,
      /\benable light\b/,
      /\bmake it light\b/,
    ],
    intent: { type: "theme", value: "light" },
  },
  {
    patterns: [
      /\bgo to the top\b/,
      /\bgo to top\b/,
      /\bback to the top\b/,
      /\bback to top\b/,
      /\bscroll to the top\b/,
      /\bscroll to top\b/,
      /\btop of the page\b/,
    ],
    intent: { type: "scroll", direction: "top" },
  },
  {
    patterns: [
      /\bgo to the bottom\b/,
      /\bgo to bottom\b/,
      /\bscroll to the bottom\b/,
      /\bscroll to bottom\b/,
      /\bbottom of the page\b/,
      /\bend of the page\b/,
    ],
    intent: { type: "scroll", direction: "bottom" },
  },
  {
    patterns: [/\bscroll down\b/, /\bmove down\b/, /\bpage down\b/, /\bgo down\b/],
    intent: { type: "scroll", direction: "down" },
  },
  {
    patterns: [/\bscroll up\b/, /\bmove up\b/, /\bpage up\b/, /\bgo up\b/],
    intent: { type: "scroll", direction: "up" },
  },
];

const PRONOUN_REFERENCE_PATTERN =
  /\b(it|its|this|that|this project|that project|this one|that one|that certificate)\b/;

function resolveTopicFromTextOrContext(
  text: string,
  convCtx?: ConversationContext
): { topicId?: string; clarifyMessage?: string; explicit: boolean } {
  const cleaned = text
    .replace(
      /^(what is|what are|what were|how does|how did|how was|why did|explain|describe|tell me about|tell me|can you explain|can you tell me about|do you know)\s+/i,
      ""
    )
    .trim();

  const ranked = scoreKnowledgeTopics(cleaned || text, convCtx);

  // Check if query relies on pronoun referencing active topic
  const contextTopicId =
    convCtx?.activeTopicId ?? convCtx?.activeGalleryProjectId ?? null;
  if (
    (ranked.length === 0 || ranked[0].score < 26) &&
    PRONOUN_REFERENCE_PATTERN.test(text) &&
    contextTopicId
  ) {
    return { topicId: contextTopicId, explicit: false };
  }

  if (ranked.length === 0 || ranked[0].score < 24) {
    return { explicit: false };
  }

  const top = ranked[0];
  const second = ranked[1];

  // Disambiguate closely matched topics (e.g. "your AI project")
  if (
    second &&
    top.topic.category === second.topic.category &&
    top.topic.id !== second.topic.id &&
    Math.abs(top.score - second.score) <= 6 &&
    top.score < 95
  ) {
    return {
      clarifyMessage: `Are you asking about ${top.topic.title} or ${second.topic.title}?`,
      explicit: true,
    };
  }

  return { topicId: top.topic.id, explicit: true };
}

function resolveArchitectureProjectFromTextOrContext(
  normalized: string,
  convCtx?: ConversationContext
): { projectId?: string; clarifyMessage?: string } {
  const candidates = scoreKnowledgeTopics(normalized, convCtx).filter(
    (item) =>
      item.topic.category === "project" &&
      Boolean(getProjectArchitecture(item.topic.id)) &&
      item.score >= 24
  );

  if (candidates.length > 0) {
    const top = candidates[0];
    const second = candidates[1];
    if (
      second &&
      top.topic.id !== second.topic.id &&
      Math.abs(top.score - second.score) <= 6 &&
      top.score < 90
    ) {
      return {
        clarifyMessage: `Which project architecture would you like—${top.topic.title} or ${second.topic.title}?`,
      };
    }
    return { projectId: top.topic.id };
  }

  if (convCtx?.activeArchitectureProjectId) {
    return { projectId: convCtx.activeArchitectureProjectId };
  }

  if (convCtx?.activeTopicId && getProjectArchitecture(convCtx.activeTopicId)) {
    return { projectId: convCtx.activeTopicId };
  }

  if (
    convCtx?.activeGalleryProjectId &&
    getProjectArchitecture(convCtx.activeGalleryProjectId)
  ) {
    return { projectId: convCtx.activeGalleryProjectId };
  }

  return {
    clarifyMessage:
      "Which project workflow should I open—Loan Approval, Voting, Debt Predictor, or DeliveryVoice?",
  };
}

function scoreArchitectureNodes(
  normalized: string,
  preferredProjectId?: string | null
): Array<{ projectId: string; step: ArchitectureStep; score: number }> {
  const results: Array<{
    projectId: string;
    step: ArchitectureStep;
    score: number;
  }> = [];

  for (const arch of PROJECT_ARCHITECTURES) {
    if (preferredProjectId && arch.projectId !== preferredProjectId) {
      continue;
    }

    for (const step of arch.nodes) {
      let score = 0;
      const normTitle = normalizeSpokenText(step.title);
      if (normalized === normTitle) {
        score = Math.max(score, 130);
      } else if (containsWholePhrase(normalized, normTitle)) {
        score = Math.max(score, 95);
      }

      for (const alias of step.aliases ?? []) {
        const normAlias = normalizeSpokenText(alias);
        if (!normAlias) continue;
        if (normalized === normAlias) {
          score = Math.max(score, 120);
        } else if (containsWholePhrase(normalized, normAlias)) {
          const wordsCount = normAlias.split(" ").length;
          score = Math.max(score, wordsCount > 1 ? 80 + wordsCount * 8 : 52);
        }
      }

      if (containsWholePhrase(normalized, step.kind)) {
        score = Math.max(score, 46);
      }

      for (const tech of step.technologies ?? []) {
        const normTech = normalizeSpokenText(tech);
        if (normTech && containsWholePhrase(normalized, normTech)) {
          score += 18;
        }
      }

      if (score > 0) {
        results.push({ projectId: arch.projectId, step, score });
      }
    }
  }

  results.sort((a, b) => b.score - a.score);
  return results;
}

function detectNodeAspect(normalized: string): ArchitectureNodeAspect {
  if (
    /\b(what happens before|receives from|what enters|comes into|inputs?|before this step|before this stage)\b/.test(
      normalized
    )
  ) {
    return "inputs";
  }
  if (
    /\b(where does (the )?data go next|what happens after|flows next|outputs?|passes to|connects to)\b/.test(
      normalized
    )
  ) {
    return "outputs";
  }
  if (
    /\b(why is (this|it|that) needed|why do we need|purpose of)\b/.test(
      normalized
    )
  ) {
    return "why";
  }
  if (
    /\b(what technologies|which technologies|tools used here|tech stack here|technologies used here)\b/.test(
      normalized
    )
  ) {
    return "technologies";
  }
  if (/\b(more detail|in detail|elaborate)\b/.test(normalized)) {
    return "detail";
  }
  return "overview";
}

function resolveArchitectureCommand(
  normalized: string,
  convCtx?: ConversationContext
): AssistantIntent | null {
  // 1. Stop walkthrough or return to overview mode vs close entire architecture explorer
  if (/\b(stop|exit|end)\s+(the\s+)?walkthrough\b/.test(normalized)) {
    return { type: "architecture-return-overview", silent: true };
  }

  if (
    /\b(close|hide|exit|collapse)\s+(the\s+)?(workflow|architecture|diagram|system architecture|how it works)\b/.test(
      normalized
    ) ||
    /\b(return|go back|back|exit)\s+to\s+(the\s+)?(portfolio|website|site|projects|page)\b/.test(
      normalized
    )
  ) {
    return { type: "close-architecture" };
  }

  // 1b. Return to workflow overview / fit entire workflow
  const wantsFullWorkflow =
    /\b(return|go back|back|switch)\s+to\s+(the\s+)?overview(\s+mode)?\b/.test(
      normalized
    ) ||
    /\b(show|view|fit)\s+(the\s+)?(entire|whole|full|complete)\s+(workflow|architecture|diagram)\b/.test(
      normalized
    ) ||
    (Boolean(convCtx?.activeArchitectureProjectId) &&
      /\b(fit view|fit to view|overview mode|show overview)\b/.test(normalized));

  if (wantsFullWorkflow && convCtx?.activeArchitectureProjectId) {
    return { type: "architecture-return-overview", silent: false };
  }

  // 2. Reset diagram viewport or layout
  if (
    /\b(reset|recenter|fit)\s+(the\s+)?(architecture|workflow|diagram|layout|view)\b/.test(
      normalized
    ) ||
    normalized === "reset architecture view"
  ) {
    return { type: "reset-architecture-view" };
  }

  // 3. Walkthrough step controls (when architecture is active or explicit step phrasing)
  const isExplicitNextStep =
    /\b(what happens next|what comes next|next step|next stage|next component|next node|go to the next step|go to the next component|show the next component)\b/.test(
      normalized
    );
  const isExplicitPrevStep =
    /\b(previous step|previous stage|previous component|previous node|go to the previous step|go to the previous component|show the previous component|step back|earlier stage)\b/.test(
      normalized
    );

  if (
    isExplicitNextStep ||
    (Boolean(convCtx?.activeArchitectureProjectId) &&
      /^(next|next one|move forward|continue walkthrough)$/.test(normalized))
  ) {
    return { type: "architecture-next-step" };
  }

  if (
    isExplicitPrevStep ||
    (Boolean(convCtx?.activeArchitectureProjectId) &&
      /^(previous|previous one|go back|back)$/.test(normalized))
  ) {
    return { type: "architecture-previous-step" };
  }

  // 4. Guided walkthrough request
  if (
    /\b(walk me through|walkthrough|walk through|guide me through|step by step)\b/.test(
      normalized
    )
  ) {
    const resolved = resolveArchitectureProjectFromTextOrContext(
      normalized,
      convCtx
    );
    if (resolved.clarifyMessage) {
      return { type: "clarify", message: resolved.clarifyMessage };
    }
    if (resolved.projectId) {
      return { type: "architecture-walkthrough", projectId: resolved.projectId };
    }
  }

  // 5. Open architecture explorer explicitly
  const isOpenArchPhrase =
    /\b(show me the (entire |whole |full |complete )?workflow|show the (entire |whole |full |complete )?workflow|open the workflow|open workflow|show workflow|open the system architecture|open architecture|show me the (entire |whole |full |complete )?architecture|show the (entire |whole |full |complete )?architecture|show architecture|(show|open|display) (its|this|that) (system )?(workflow|architecture)|show me how (it|this|that|\w+(\s+\w+)*) works|open how (it|this|that|\w+(\s+\w+)*) works|explain the .* (workflow|architecture)|show the .* (workflow|architecture))\b/.test(
      normalized
    );

  if (isOpenArchPhrase) {
    const resolved = resolveArchitectureProjectFromTextOrContext(
      normalized,
      convCtx
    );
    if (resolved.clarifyMessage) {
      return { type: "clarify", message: resolved.clarifyMessage };
    }
    if (resolved.projectId) {
      return { type: "open-architecture", projectId: resolved.projectId };
    }
  }

  // 6. Active architecture node follow-ups & explicit component questions
  const isActiveNodeQuestion =
    Boolean(convCtx?.activeArchitectureProjectId) &&
    Boolean(convCtx?.activeArchitectureNodeId) &&
    /\b(what does this component do|what happens (at|in) (this|that) (stage|step|component|node)|why is (this|that) needed|what technologies are used here|where does (the )?data go next|what happens before (this|that) (step|stage)|explain (this|that) (part|component|stage|step|node)( in more detail)?|how does (this|it) connect)\b/.test(
      normalized
    );

  if (
    isActiveNodeQuestion &&
    convCtx?.activeArchitectureProjectId &&
    convCtx?.activeArchitectureNodeId
  ) {
    // Check if question explicitly targets another node (e.g., "How does this connect to the backend?")
    const aspect = detectNodeAspect(normalized);
    if (aspect === "overview" && /\bconnect to\b/.test(normalized)) {
      const targetMatches = scoreArchitectureNodes(
        normalized,
        convCtx.activeArchitectureProjectId
      ).filter((m) => m.step.id !== convCtx.activeArchitectureNodeId);
      if (targetMatches.length > 0 && targetMatches[0].score >= 45) {
        return {
          type: "explain-architecture-node",
          projectId: convCtx.activeArchitectureProjectId,
          nodeId: targetMatches[0].step.id,
          aspect: "inputs",
        };
      }
    }

    return {
      type: "explain-architecture-node",
      projectId: convCtx.activeArchitectureProjectId,
      nodeId: convCtx.activeArchitectureNodeId,
      aspect,
    };
  }

  // Explicit node request such as "Explain the frontend", "What happens during the final 100 metres?",
  // or "How does shared location memory work?"
  const isNodeActionCue =
    /\b(explain|what is|what does|what happens|how does|tell me about|show me|inspect|describe)\b/.test(
      normalized
    );
  const mentionsWholeProject =
    /\b(project|system|predictor|application|delivery app)\b/.test(normalized) &&
    !/\b(component|stage|step|node|frontend|backend|ui|api|fastapi|preprocessing|model|classifier|shap|contract|wallet|web3|access|rbac|tally|order|address|lookup|memory|100 metres|arrival|completion|partner|future partner|second partner|shared location memory)\b/.test(
      normalized
    );

  if (isNodeActionCue && !mentionsWholeProject) {
    const explicitProjectMatch = scoreKnowledgeTopics(normalized, convCtx).find(
      (item) =>
        item.topic.category === "project" &&
        Boolean(getProjectArchitecture(item.topic.id)) &&
        item.score >= 70
    );

    const scopeProjectId =
      explicitProjectMatch?.topic.id ??
      convCtx?.activeArchitectureProjectId ??
      null;

    // Look for strong node match when either a project architecture is active OR user clearly named a component role rather than a skill section
    const hasSkillCue = SKILL_CONTEXT_WORDS.test(normalized);
    if (!hasSkillCue || scopeProjectId) {
      const nodeMatches = scoreArchitectureNodes(normalized, scopeProjectId);
      if (nodeMatches.length > 0 && nodeMatches[0].score >= 48) {
        const top = nodeMatches[0];
        const second = nodeMatches[1];
        if (
          !scopeProjectId &&
          second &&
          top.projectId !== second.projectId &&
          Math.abs(top.score - second.score) <= 10
        ) {
          const firstTitle =
            getProjectArchitecture(top.projectId)?.title ?? top.projectId;
          const secondTitle =
            getProjectArchitecture(second.projectId)?.title ?? second.projectId;
          return {
            type: "clarify",
            message: `Multiple projects have a matching component. Do you mean ${top.step.title} in ${firstTitle}, or ${second.step.title} in ${secondTitle}?`,
          };
        }

        return {
          type: "explain-architecture-node",
          projectId: top.projectId,
          nodeId: top.step.id,
          aspect: detectNodeAspect(normalized),
        };
      }
    }
  }

  return null;
}

export function interpretPortfolioCommand(
  rawInput: string,
  convCtx?: ConversationContext,
  navCtx?: SessionNavigationContext
): AssistantIntent {
  const normalized = normalizeSpokenText(rawInput);
  if (!normalized) {
    return { type: "unknown" };
  }

  if (NEGATION_PATTERN.test(normalized)) {
    return {
      type: "clarify",
      message:
        "It sounded like you wanted to skip that. What should I open or explain instead?",
    };
  }

  // Architecture workflow, walkthrough, and component commands take precedence over generic "close"/"next"
  const archIntent = resolveArchitectureCommand(normalized, convCtx);
  if (archIntent) {
    return archIntent;
  }

  // Interactive 3D contact card side & professional-links voice controls
  if (
    /\b(flip (the )?(contact |business |developer )?card|turn (the )?card over|turn over (the )?card)\b/.test(
      normalized
    )
  ) {
    return { type: "contact-card", side: "toggle" };
  }
  if (
    /\b(show|flip to|open|view)?\s*(the\s+)?back (side )?(of\s+(the\s+)?card)?\b/.test(
      normalized
    ) ||
    /\b(back side|card back|qr code)\b/.test(normalized)
  ) {
    return { type: "contact-card", side: "back" };
  }
  if (
    /\b(show|flip to|open|view)?\s*(the\s+)?front (side )?(of\s+(the\s+)?card)?\b/.test(
      normalized
    ) ||
    /\b(front side|card front)\b/.test(normalized)
  ) {
    return { type: "contact-card", side: "front" };
  }
  if (
    /\b(professional links|social links|profile links|your links|his links)\b/.test(
      normalized
    )
  ) {
    return { type: "contact-card", side: "back", speakLinks: true };
  }

  for (const entry of NON_NAV_PATTERNS) {
    if (entry.patterns.some((pattern) => pattern.test(normalized))) {
      return entry.intent;
    }
  }

  // Assistant & Owner identity introductions
  if (
    /\b(who are you|what are you|whats your name|what is your name|introduce yourself)\b/.test(
      normalized
    )
  ) {
    return { type: "introduce", subject: "assistant" };
  }

  if (
    /\b(who is musthaba|tell me about musthaba|introduce musthaba|tell me about yourself|what kind of developer)\b/.test(
      normalized
    )
  ) {
    return { type: "introduce", subject: "owner" };
  }

  // Explicit follow-up requests ("tell me more", "go on", "what else")
  if (
    /^(tell me more|more details|elaborate|continue|go on|what else|anything else|tell me more about (it|this|that))$/i.test(
      normalized
    )
  ) {
    return { type: "follow-up" };
  }

  // Compare two topics ("compare X and Y", "X vs Y", "difference between X and Y")
  const compareMatch =
    normalized.match(/^(?:compare|difference between)\s+(.+?)\s+(?:and|with|to)\s+(.+)$/) ??
    normalized.match(/^(.+?)\s+(?:vs|versus)\s+(.+)$/);
  if (compareMatch) {
    const firstRanked = scoreKnowledgeTopics(compareMatch[1], convCtx);
    const secondRanked = scoreKnowledgeTopics(compareMatch[2], convCtx);
    if (
      firstRanked.length > 0 &&
      secondRanked.length > 0 &&
      firstRanked[0].score >= 24 &&
      secondRanked[0].score >= 24
    ) {
      return {
        type: "compare",
        topicIds: [firstRanked[0].topic.id, secondRanked[0].topic.id],
      };
    }
    return {
      type: "clarify",
      message:
        "Which two projects or topics would you like to compare?",
    };
  }

  // Contextual navigation follow-ups ("next project", "the blockchain one", "go back")
  const navFollowUp = resolveContextualFollowUp(normalized, navCtx);
  if (navFollowUp) {
    return navFollowUp;
  }

  // Specific aspect questions (implementation, architecture, technologies, problem, features, results, challenges)
  const isImplementationQ =
    /\b(how does (it|this|that|\w+(\s+\w+)*) work|how did (you|he) build|how was (it|this|that) built|how did (you|he) develop|implementation|how it works)\b/.test(
      normalized
    );
  const isArchitectureQ = /\b(architecture|system design|how is (it|this) designed)\b/.test(
    normalized
  );
  const isTechQ =
    /\b(what technologies|which technologies|technologies used|tech stack|what tools|what did (you|he) use|what languages|programming languages)\b/.test(
      normalized
    );
  const isProblemQ =
    /\b(why did (you|he) build|what problem|problem solved|what does (it|this) solve|purpose of)\b/.test(
      normalized
    );
  const isFeaturesQ =
    /\b(what can (it|this) do|features|capabilities|functionality)\b/.test(
      normalized
    );
  const isResultsQ =
    /\b(what were the results|results|outcomes|metrics|impact|published|achievements)\b/.test(
      normalized
    ) && !/\bcertifications?\b/.test(normalized);
  const isChallengesQ =
    /\b(challenges|difficulties|hardest part)\b/.test(normalized);
  const isHackathonQ =
    /\b(which hackathon|what hackathon|hackathon|competition)\b/.test(normalized);
  const isSimulationQ =
    /\b(simulated|which functionality is simulated|what is simulated|real vs simulated)\b/.test(
      normalized
    ) && !/\b(forage|walmart)\b/.test(normalized);

  if (
    isImplementationQ ||
    isArchitectureQ ||
    isTechQ ||
    isProblemQ ||
    isFeaturesQ ||
    isResultsQ ||
    isChallengesQ ||
    isHackathonQ ||
    isSimulationQ
  ) {
    const resolved = resolveTopicFromTextOrContext(normalized, convCtx);
    if (resolved.clarifyMessage) {
      return { type: "clarify", message: resolved.clarifyMessage };
    }

    // For global tech queries ("What programming languages does he know?", "What technologies does he use?")
    let topicId = resolved.topicId;
    let shouldNavigate = false;
    if (
      !topicId &&
      isTechQ &&
      !PRONOUN_REFERENCE_PATTERN.test(normalized) &&
      /\b(he|musthaba|you)\b/.test(normalized) &&
      !/\bused?\b/.test(normalized)
    ) {
      topicId = /\blanguages?\b/.test(normalized)
        ? "programming-languages"
        : "skills-overview";
      shouldNavigate = true;
    } else if (!topicId && isTechQ && convCtx?.activeTopicId) {
      topicId = convCtx.activeTopicId;
    } else if (
      resolved.explicit &&
      (topicId === "programming-languages" || topicId === "skills-overview")
    ) {
      shouldNavigate = true;
    }

    if (!topicId && (isHackathonQ || isSimulationQ)) {
      topicId = convCtx?.activeTopicId ?? "voice-delivery-navigation";
    }

    if (isHackathonQ) return { type: "hackathon", topicId };
    if (isSimulationQ) return { type: "simulation", topicId };
    if (isArchitectureQ) return { type: "architecture", topicId };
    if (isImplementationQ) return { type: "implementation", topicId };
    if (isTechQ) return { type: "technologies", topicId, shouldNavigate };
    if (isProblemQ) return { type: "problem", topicId };
    if (isFeaturesQ) return { type: "features", topicId };
    if (isResultsQ) return { type: "results", topicId };
    if (isChallengesQ) return { type: "challenges", topicId };
  }

  // Distinguish explicit navigation requests vs informational questions
  const isExplicitNav =
    /^(show me|take me to|go to|navigate to|open|scroll to|jump to)\b/.test(
      normalized
    );
  const isQuestion =
    /^(what|who|where|when|how|why|which|explain|describe|tell me|can you|do you|does he|has he|is he|are there)\b/.test(
      normalized
    );

  // Explicit navigation commands ("Show me your internship", "Take me to projects")
  if (isExplicitNav && !/\bwhere can i\b/.test(normalized)) {
    const cleaned = normalized
      .replace(
        /^(show me|take me to|go to|navigate to|open|scroll to|jump to)\s+/i,
        ""
      )
      .trim();

    const ranked = scoreNavigationPool(cleaned || normalized, NAVIGATION_TARGETS, navCtx);
    if (ranked.length > 0 && ranked[0].score >= 24) {
      const top = ranked[0];
      const second = ranked[1];
      if (
        second &&
        top.score < 50 &&
        top.score - second.score <= 3 &&
        top.target.id !== second.target.parentId &&
        second.target.id !== top.target.parentId
      ) {
        return {
          type: "clarify",
          message: `Did you mean ${top.target.title} or ${second.target.title}?`,
        };
      }
      return { type: "navigate", target: top.target };
    }
  }

  // Informational questions ("What is your loan approval project?", "Does he have internship experience?")
  if (isQuestion) {
    const resolved = resolveTopicFromTextOrContext(normalized, convCtx);
    if (resolved.clarifyMessage) {
      return { type: "clarify", message: resolved.clarifyMessage };
    }
    if (resolved.topicId) {
      const isSummaryStyle = /^(what is|where is|where can|is he|does he|has he)\b/.test(
        normalized
      );
      return {
        type: isSummaryStyle ? "summarize" : "explain",
        topicId: resolved.topicId,
        shouldNavigate: true,
      };
    }
    return { type: "unknown" };
  }

  // Bare noun / topic phrase fallback (e.g. typed "loan approval", "react", "meta certificate")
  const navRanked = scoreNavigationPool(normalized, NAVIGATION_TARGETS, navCtx);
  const topicRanked = scoreKnowledgeTopics(normalized, convCtx);

  if (
    topicRanked.length > 0 &&
    topicRanked[0].score >= 30 &&
    (!navRanked.length || topicRanked[0].score >= navRanked[0].score)
  ) {
    const t = getKnowledgeTopic(topicRanked[0].topic.id);
    if (t && !t.navigationTarget) {
      return { type: "explain", topicId: t.id, shouldNavigate: false };
    }
  }

  if (navRanked.length > 0 && navRanked[0].score >= 24) {
    return { type: "navigate", target: navRanked[0].target };
  }

  return { type: "unknown" };
}

export function interpretVoiceAlternatives(
  transcripts: string[],
  convCtx?: ConversationContext,
  navCtx?: SessionNavigationContext
): { intent: AssistantIntent; matchedTranscript: string } {
  for (const transcript of transcripts) {
    const intent = interpretPortfolioCommand(transcript, convCtx, navCtx);
    if (intent.type !== "unknown") {
      return { intent, matchedTranscript: transcript };
    }
  }

  return {
    intent: { type: "unknown" },
    matchedTranscript: transcripts[0] ?? "",
  };
}
