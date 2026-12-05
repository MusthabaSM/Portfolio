import {
  getKnowledgeTopic,
  KNOWLEDGE_TOPICS,
} from "@/data/portfolio-knowledge";
import { PROJECT_ARCHITECTURES } from "@/data/project-architectures";
import {
  NAVIGATION_TARGETS,
  type ArchitectureNodeAspect,
  type ConversationContext,
} from "@/lib/portfolio-commands";
import {
  formatForSpeech,
  generateArchitectureNodeResponse,
  generateArchitectureOverviewResponse,
  generateKnowledgeResponse,
} from "@/lib/portfolio-responses";
import {
  AUDIO_PROCESSING_PROFILE,
  PRONUNCIATION_VERSION,
  VOICE_REFERENCE_ID,
} from "@/lib/voice-pronunciation";

export function getVoiceCatalogProfile() {
  return {
    pronunciationVersion: PRONUNCIATION_VERSION,
    voiceReferenceId: VOICE_REFERENCE_ID,
    audioProcessingProfile: AUDIO_PROCESSING_PROFILE,
  };
}

export interface VoiceManifestEntry {
  id: string;
  category:
    | "introduction"
    | "navigation"
    | "knowledge"
    | "architecture"
    | "walkthrough"
    | "system";
  speechText: string;
  hash: string;
  audioFile: string;
  preview?: boolean;
}

export interface VoiceManifest {
  version: number;
  hashAlgorithm: "sha256";
  generatedAt: string;
  voiceReferenceId?: string;
  pronunciationVersion?: string;
  audioProcessingProfile?: string;
  totalEntries: number;
  entries: VoiceManifestEntry[];
}

export interface RawVoiceResponseCandidate {
  id: string;
  category: VoiceManifestEntry["category"];
  speechText: string;
  preview?: boolean;
}

const EMPTY_CONTEXT: ConversationContext = {
  activeTopicId: null,
  previousTopicIds: [],
  lastIntent: null,
  lastQuestion: null,
  lastResponse: null,
  lastNavigationTarget: null,
  activeArchitectureProjectId: null,
  activeArchitectureNodeId: null,
};

const NODE_ASPECTS: ReadonlyArray<ArchitectureNodeAspect> = [
  "overview",
  "technologies",
  "inputs",
  "outputs",
  "why",
  "detail",
];

/**
 * Enumerates all predictable spoken responses by invoking the portfolio's
 * actual navigation targets, knowledge base, architecture explorer, and
 * response generators. Identical speech text is deduplicated by the caller
 * using its SHA-256 content hash.
 */
export function collectPredictableVoiceResponses(): RawVoiceResponseCandidate[] {
  const candidates: RawVoiceResponseCandidate[] = [];

  const push = (
    id: string,
    category: VoiceManifestEntry["category"],
    text: string,
    preview = false
  ) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    candidates.push({
      id,
      category,
      speechText: trimmed,
      preview,
    });
  };

  // 1. Introductions (preview includes both assistant & owner intro)
  const assistantIntro = generateKnowledgeResponse(
    { type: "introduce", subject: "assistant" },
    EMPTY_CONTEXT
  );
  push("intro-assistant", "introduction", assistantIntro.speechText, true);

  const ownerIntro = generateKnowledgeResponse(
    { type: "introduce", subject: "owner" },
    EMPTY_CONTEXT
  );
  push("intro-owner", "introduction", ownerIntro.speechText);

  // 2. Navigation target acknowledgements
  for (const target of NAVIGATION_TARGETS) {
    push(
      `nav-${target.id}`,
      "navigation",
      formatForSpeech(target.response)
    );
  }

  // 3. Contextual follow-up navigation clarifies
  const contextualClarifies: Array<[string, string]> = [
    ["nav-no-prev", "No previous destination yet."],
    ["nav-which-parent", "Which section should I open?"],
    ["nav-next-what", "Say next project or certificate."],
    ["nav-prev-what", "Say previous project or certificate."],
    ["nav-pick-section", "Projects, skills, or certifications?"],
  ];
  for (const [id, msg] of contextualClarifies) {
    push(id, "navigation", formatForSpeech(msg));
  }

  const listLabels = [
    "project",
    "certificate",
    "skill category",
    "journey entry",
    "contact option",
  ];
  for (const label of listLabels) {
    const slug = label.replace(/\s+/g, "-");
    push(
      `nav-first-${slug}`,
      "navigation",
      formatForSpeech(`Already at the first ${label}.`)
    );
    push(
      `nav-last-${slug}`,
      "navigation",
      formatForSpeech(`Already at the last ${label}.`)
    );
  }

  // 3b. Interactive 3D contact card responses
  const contactCardResponses: Array<[string, string]> = [
    ["contact-card-flip", "Flipping the contact card."],
    ["contact-card-front", "Showing the front of the card."],
    ["contact-card-back", "Showing card links and CV."],
  ];
  for (const [id, msg] of contactCardResponses) {
    push(id, "navigation", formatForSpeech(msg));
  }

  const previewTopicIds = new Set([
    "btech",
    "skills-overview",
    "voice-delivery-navigation",
  ]);

  // 4. Knowledge base topics (meaningful aspects & follow-ups; avoid redundant missing-field stubs on individual skills)
  for (const topic of KNOWLEDGE_TOPICS) {
    const summarizeRes = generateKnowledgeResponse(
      { type: "summarize", topicId: topic.id },
      EMPTY_CONTEXT
    );
    push(
      `topic-${topic.id}-summarize`,
      "knowledge",
      summarizeRes.speechText,
      previewTopicIds.has(topic.id)
    );

    const explainRes = generateKnowledgeResponse(
      { type: "explain", topicId: topic.id },
      EMPTY_CONTEXT
    );
    push(
      `topic-${topic.id}-explain`,
      "knowledge",
      explainRes.speechText
    );

    const isIndividualSkill = topic.id.startsWith("skill-");
    if (isIndividualSkill) {
      continue;
    }

    const aspectIntents: Array<{
      aspect:
        | "technologies"
        | "features"
        | "architecture"
        | "implementation"
        | "problem"
        | "results"
        | "challenges"
        | "hackathon"
        | "simulation";
      include: boolean;
    }> = [
      { aspect: "technologies", include: Boolean(topic.technologies?.length) || topic.category === "project" },
      { aspect: "features", include: Boolean(topic.features?.length) || topic.category === "project" },
      { aspect: "architecture", include: Boolean(topic.architecture) || topic.category === "project" },
      { aspect: "implementation", include: Boolean(topic.implementation) || topic.category === "project" },
      { aspect: "problem", include: Boolean(topic.problemSolved) || topic.category === "project" },
      { aspect: "results", include: Boolean(topic.results?.length) || topic.category === "project" },
      { aspect: "challenges", include: Boolean(topic.challenges?.length) || topic.category === "project" },
      { aspect: "hackathon", include: Boolean(topic.hackathon) },
      { aspect: "simulation", include: Boolean(topic.simulationScope) },
    ];

    for (const { aspect, include } of aspectIntents) {
      if (!include) continue;
      const aspectRes = generateKnowledgeResponse(
        { type: aspect, topicId: topic.id },
        EMPTY_CONTEXT
      );
      push(
        `topic-${topic.id}-${aspect}`,
        "knowledge",
        aspectRes.speechText
      );
    }

    // Walk deterministic follow-up sequence for non-individual-skill topics
    if (topic.category !== "skill" || topic.id === "skills-overview") {
      let accumulatedResponse = summarizeRes.displayText;
      for (let step = 0; step < 8; step += 1) {
        const followRes = generateKnowledgeResponse(
          { type: "follow-up" },
          {
            ...EMPTY_CONTEXT,
            activeTopicId: topic.id,
            lastResponse: accumulatedResponse,
          }
        );
        push(
          `topic-${topic.id}-followup-${step + 1}`,
          "knowledge",
          followRes.speechText
        );
        if (
          followRes.finalState === "idle" ||
          accumulatedResponse.includes(followRes.displayText)
        ) {
          break;
        }
        accumulatedResponse = `${accumulatedResponse} ${followRes.displayText}`;
      }
    }
  }

  // 5. Project architecture overviews, node aspects & walkthrough steps
  for (const arch of PROJECT_ARCHITECTURES) {
    const overviewRes = generateArchitectureOverviewResponse(arch.projectId);
    push(
      `arch-${arch.projectId}-overview`,
      "architecture",
      overviewRes.speechText,
      arch.projectId === "loan-approval"
    );

    for (const step of arch.nodes) {
      for (const aspect of NODE_ASPECTS) {
        const nodeRes = generateArchitectureNodeResponse(
          arch.projectId,
          step.id,
          aspect
        );

        push(
          `arch-${arch.projectId}-${step.id}-${aspect}`,
          aspect === "overview" ? "walkthrough" : "architecture",
          nodeRes.speechText
        );
      }
    }
  }

  // 6. Standard system, theme, scrolling, error, and clarify responses
  const helpRes = generateKnowledgeResponse({ type: "help" }, EMPTY_CONTEXT);
  push("sys-help", "system", helpRes.speechText);

  const unknownRes = generateKnowledgeResponse(
    { type: "unknown" },
    EMPTY_CONTEXT
  );
  push("sys-unknown", "system", unknownRes.speechText);

  const repeatEmptyRes = generateKnowledgeResponse(
    { type: "repeat" },
    EMPTY_CONTEXT
  );
  push("sys-repeat-empty", "system", repeatEmptyRes.speechText);

  const followUpEmptyRes = generateKnowledgeResponse(
    { type: "follow-up" },
    EMPTY_CONTEXT
  );
  push("sys-followup-empty", "system", followUpEmptyRes.speechText);

  const noTopicTechRes = generateKnowledgeResponse(
    { type: "technologies" },
    EMPTY_CONTEXT
  );
  push("sys-tech-no-topic", "system", noTopicTechRes.speechText);

  const noTopicProblemRes = generateKnowledgeResponse(
    { type: "problem" },
    EMPTY_CONTEXT
  );
  push("sys-aspect-no-topic", "system", noTopicProblemRes.speechText);

  const systemMessages: Array<[string, string]> = [
    ["sys-theme-dark", "Switched to dark mode."],
    ["sys-theme-light", "Switched to light mode."],
    ["sys-scroll-top", "Back to the top."],
    ["sys-scroll-bottom", "Scrolling to the bottom."],
    ["sys-scroll-down", "Scrolling down."],
    ["sys-scroll-up", "Scrolling up."],
    ["sys-history-empty", "No previous destination yet."],
    ["sys-arch-closed", "Closed the architecture view."],
    ["sys-arch-none-open", "No workflow is open."],
    ["sys-arch-reset", "Reset the diagram view."],
    ["sys-arch-no-workflow", "No workflow is open yet."],
    ["sys-arch-final-stage", "Already at the final stage."],
    ["sys-arch-first-stage", "Already at the first stage."],
    ["sys-arch-walkthrough-done", "Walkthrough complete."],
    [
      "sys-clarify-negation",
      "It sounded like you wanted to skip that. What should I open or explain instead?",
    ],
    [
      "sys-clarify-compare",
      "Which two projects or topics would you like to compare?",
    ],
    [
      "sys-clarify-arch-project",
      "Which project workflow should I open—Loan Approval, Voting, Debt Predictor, or DeliveryVoice?",
    ],
    [
      "sys-clarify-project-compare",
      "Please name two projects or topics to compare.",
    ],
  ];

  for (const [id, msg] of systemMessages) {
    push(id, "system", formatForSpeech(msg));
  }

  // Ensure common compare pair (loan-approval vs decentralized-voting) is included
  if (
    getKnowledgeTopic("loan-approval") &&
    getKnowledgeTopic("decentralized-voting")
  ) {
    const compareRes = generateKnowledgeResponse(
      {
        type: "compare",
        topicIds: ["loan-approval", "decentralized-voting"],
      },
      EMPTY_CONTEXT
    );
    push("compare-loan-vs-voting", "knowledge", compareRes.speechText);
  }

  return candidates;
}
