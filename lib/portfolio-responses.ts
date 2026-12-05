import {
  getArchitectureNodeKnowledge,
  getKnowledgeTopic,
  type KnowledgeTopic,
} from "@/data/portfolio-knowledge";
import { getProjectArchitecture } from "@/data/project-architectures";
import { formatForSpeech } from "@/lib/voice-pronunciation";
import type {
  ArchitectureNodeAspect,
  AssistantIntent,
  ConversationContext,
} from "@/lib/portfolio-commands";

export { formatForSpeech } from "@/lib/voice-pronunciation";

export interface GeneratedResponse {
  displayText: string;
  speechText: string;
  navigateTargetId?: string;
  activeTopicId?: string | null;
  followUpSuggestions: string[];
  finalState: "success" | "error" | "idle";
}

function formatListNaturally(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function getFollowUpSuggestions(topic?: KnowledgeTopic): string[] {
  if (!topic) {
    return [
      "Tell me about Musthaba",
      "What projects has he built?",
      "Is he looking for work?",
    ];
  }

  switch (topic.category) {
    case "project":
      return [
        "How does it work?",
        "What technologies were used?",
        "What were the results?",
      ];
    case "experience":
    case "research":
    case "education":
      return [
        "Tell me more",
        "What technologies did he use?",
        "Show me his projects",
      ];
    case "skill":
      return [
        "Show me his projects",
        "Tell me about his internship",
        "What about databases?",
      ];
    case "career":
      return [
        "How can I contact him?",
        "Where is his resume?",
        "What projects has he built?",
      ];
    default:
      return [
        "Tell me more",
        "What skills does he have?",
        "Show me his projects",
      ];
  }
}

function buildTopicAspectResponse(
  topic: KnowledgeTopic,
  aspect:
    | "explain"
    | "summarize"
    | "technologies"
    | "features"
    | "architecture"
    | "implementation"
    | "problem"
    | "results"
    | "challenges"
    | "hackathon"
    | "simulation",
  shouldNavigate: boolean
): GeneratedResponse {
  const suggestions = getFollowUpSuggestions(topic);
  const navTarget = shouldNavigate ? topic.navigationTarget : undefined;

  switch (aspect) {
    case "explain":
    case "summarize": {
      return {
        displayText: topic.summary,
        speechText: formatForSpeech(topic.summary),
        navigateTargetId: navTarget,
        activeTopicId: topic.id,
        followUpSuggestions: suggestions,
        finalState: "success",
      };
    }

    case "technologies": {
      if (topic.technologies && topic.technologies.length > 0) {
        const prefix =
          topic.category === "experience" || topic.category === "research"
            ? `${topic.title} involved`
            : topic.category === "identity"
            ? "Musthaba works with"
            : `${topic.title} uses`;
        const text = `${prefix} ${formatListNaturally(topic.technologies)}.`;
        return {
          displayText: text,
          speechText: formatForSpeech(text),
          navigateTargetId: navTarget,
          activeTopicId: topic.id,
          followUpSuggestions: suggestions,
          finalState: "success",
        };
      }
      const missing = "No separate tech stack is listed there, though I can share his core skills.";
      return {
        displayText: missing,
        speechText: formatForSpeech(missing),
        activeTopicId: topic.id,
        followUpSuggestions: ["What technologies does he use?", "Tell me more"],
        finalState: "idle",
      };
    }

    case "features": {
      if (topic.features && topic.features.length > 0) {
        const items = formatListNaturally(
          topic.features.map((f) => f.charAt(0).toLowerCase() + f.slice(1).replace(/\.$/, ""))
        );
        const text =
          topic.category === "project"
            ? `It supports ${items}.`
            : `Highlights include ${items}.`;
        return {
          displayText: text,
          speechText: formatForSpeech(text),
          activeTopicId: topic.id,
          followUpSuggestions: suggestions,
          finalState: "success",
        };
      }
      const fallback = topic.detailedExplanation ?? topic.summary;
      return {
        displayText: fallback,
        speechText: formatForSpeech(fallback),
        activeTopicId: topic.id,
        followUpSuggestions: suggestions,
        finalState: "idle",
      };
    }

    case "architecture": {
      const arch = topic.architecture ?? topic.implementation;
      if (arch) {
        return {
          displayText: arch,
          speechText: formatForSpeech(arch),
          activeTopicId: topic.id,
          followUpSuggestions: suggestions,
          finalState: "success",
        };
      }
      const missing =
        topic.category === "project"
          ? `There isn't an architecture workflow for ${topic.title}.`
          : topic.summary;
      return {
        displayText: missing,
        speechText: formatForSpeech(missing),
        activeTopicId: topic.id,
        followUpSuggestions: ["What technologies were used?", "Tell me more"],
        finalState: "idle",
      };
    }

    case "implementation": {
      const impl = topic.implementation ?? topic.architecture ?? topic.detailedExplanation;
      if (impl) {
        return {
          displayText: impl,
          speechText: formatForSpeech(impl),
          activeTopicId: topic.id,
          followUpSuggestions: suggestions,
          finalState: "success",
        };
      }
      const missing =
        topic.category === "project"
          ? `Detailed implementation steps aren't listed for ${topic.title}.`
          : topic.summary;
      return {
        displayText: missing,
        speechText: formatForSpeech(missing),
        activeTopicId: topic.id,
        followUpSuggestions: suggestions,
        finalState: "idle",
      };
    }

    case "problem": {
      if (topic.problemSolved) {
        return {
          displayText: topic.problemSolved,
          speechText: formatForSpeech(topic.problemSolved),
          activeTopicId: topic.id,
          followUpSuggestions: suggestions,
          finalState: "success",
        };
      }
      return {
        displayText: topic.summary,
        speechText: formatForSpeech(topic.summary),
        activeTopicId: topic.id,
        followUpSuggestions: suggestions,
        finalState: "idle",
      };
    }

    case "results": {
      if (topic.results && topic.results.length > 0) {
        const text = topic.results[0];
        return {
          displayText: text,
          speechText: formatForSpeech(text),
          activeTopicId: topic.id,
          followUpSuggestions: suggestions,
          finalState: "success",
        };
      }
      const missing = `No separate metrics are listed for ${topic.title}.`;
      return {
        displayText: missing,
        speechText: formatForSpeech(missing),
        activeTopicId: topic.id,
        followUpSuggestions: ["How does it work?", "What technologies were used?"],
        finalState: "idle",
      };
    }

    case "challenges": {
      if (topic.challenges && topic.challenges.length > 0) {
        const text = topic.challenges[0];
        return {
          displayText: text,
          speechText: formatForSpeech(text),
          activeTopicId: topic.id,
          followUpSuggestions: suggestions,
          finalState: "success",
        };
      }
      const missing = `No separate engineering challenges are listed for ${topic.title}.`;
      return {
        displayText: missing,
        speechText: formatForSpeech(missing),
        activeTopicId: topic.id,
        followUpSuggestions: ["How does it work?", "What technologies were used?"],
        finalState: "idle",
      };
    }

    case "hackathon": {
      if (topic.hackathon) {
        return {
          displayText: topic.hackathon,
          speechText: formatForSpeech(topic.hackathon),
          activeTopicId: topic.id,
          followUpSuggestions: suggestions,
          finalState: "success",
        };
      }
      const missing = "That wasn't a hackathon entry.";
      return {
        displayText: missing,
        speechText: formatForSpeech(missing),
        activeTopicId: topic.id,
        followUpSuggestions: suggestions,
        finalState: "idle",
      };
    }

    case "simulation": {
      if (topic.simulationScope) {
        return {
          displayText: topic.simulationScope,
          speechText: formatForSpeech(topic.simulationScope),
          activeTopicId: topic.id,
          followUpSuggestions: suggestions,
          finalState: "success",
        };
      }
      const missing = `No simulated scope applies to ${topic.title}.`;
      return {
        displayText: missing,
        speechText: formatForSpeech(missing),
        activeTopicId: topic.id,
        followUpSuggestions: suggestions,
        finalState: "idle",
      };
    }
  }
}

const ARCHITECTURE_SPOKEN_OVERVIEWS: Readonly<Record<string, string>> = {
  "loan-approval":
    "Here's how it works. Applicant data goes through an ML model, and SHAP explains the lending decision.",
  "decentralized-voting":
    "Here's how it works. Voters connect a wallet, pass Solidity checks, and record ballots on Ethereum.",
  "technical-debt-predictor":
    "Here's how it works. Git commits and code metrics pass through XGBoost to flag risky modules.",
  "voice-delivery-navigation":
    "Here's how it works. DeliveryVoice checks saved PostGIS landmarks and guides riders over the final 100 metres.",
};

function lowerFirst(value: string): string {
  return value.length === 0 ? value : `${value.charAt(0).toLowerCase()}${value.slice(1)}`;
}

export function generateArchitectureOverviewResponse(
  projectId: string
): GeneratedResponse {
  const arch = getProjectArchitecture(projectId);
  if (!arch) {
    const missing = "That project doesn't have an architecture diagram.";
    return {
      displayText: missing,
      speechText: missing,
      activeTopicId: projectId,
      followUpSuggestions: getFollowUpSuggestions(),
      finalState: "error",
    };
  }

  const text = ARCHITECTURE_SPOKEN_OVERVIEWS[projectId] ?? `Here's how ${arch.title} works.`;
  return {
    displayText: text,
    speechText: formatForSpeech(text),
    activeTopicId: projectId,
    followUpSuggestions: [
      "Walk me through this project",
      "What happens next?",
      "Close the workflow",
    ],
    finalState: "success",
  };
}

export function generateArchitectureNodeResponse(
  projectId: string,
  nodeId: string,
  aspect: ArchitectureNodeAspect = "overview"
): GeneratedResponse {
  const nodeKnowledge = getArchitectureNodeKnowledge(projectId, nodeId);
  if (!nodeKnowledge) {
    const missing = "I couldn't find details for that architecture stage.";
    return {
      displayText: missing,
      speechText: missing,
      activeTopicId: projectId,
      followUpSuggestions: ["Walk me through this project", "What happens next?"],
      finalState: "error",
    };
  }

  const { step, incoming, outgoing } = nodeKnowledge;
  const incomingNames = incoming.map((i) => i.node.title);
  const outgoingNames = outgoing.map((o) => o.node.title);

  let text = "";
  switch (aspect) {
    case "technologies": {
      if (step.technologies && step.technologies.length > 0) {
        text = `${step.title} runs on ${formatListNaturally(step.technologies)}.`;
      } else {
        text = `${step.title}: ${step.summary}`;
      }
      break;
    }

    case "inputs": {
      if (incomingNames.length > 0) {
        const sources = formatListNaturally(incomingNames);
        text = `${step.title} receives ${lowerFirst(step.inputsSummary)} from ${sources}.`;
      } else {
        text = `${step.title} starts the workflow with ${lowerFirst(step.inputsSummary)}.`;
      }
      break;
    }

    case "outputs": {
      if (outgoingNames.length > 0) {
        const targets = formatListNaturally(outgoingNames);
        text = `${step.title} passes ${lowerFirst(step.outputsSummary)} to ${targets}.`;
      } else {
        text = `${step.title} produces ${lowerFirst(step.outputsSummary)}.`;
      }
      break;
    }

    case "why":
    case "detail": {
      text = `${step.title}: ${step.explanation}`;
      break;
    }

    case "overview":
    default: {
      text = `${step.title}: ${step.summary}`;
      break;
    }
  }

  return {
    displayText: text,
    speechText: formatForSpeech(text),
    activeTopicId: projectId,
    followUpSuggestions: [
      "What happens next?",
      "What technologies are used here?",
      "Explain this part in more detail",
    ],
    finalState: "success",
  };
}

export function generateKnowledgeResponse(
  intent: AssistantIntent,
  ctx: ConversationContext
): GeneratedResponse {
  switch (intent.type) {
    case "introduce": {
      const topic = getKnowledgeTopic(
        intent.subject === "assistant" ? "assistant-identity" : "musthaba-identity"
      );
      if (!topic) {
        const fallback = "I'm Musthaba's portfolio assistant. How can I help?";
        return {
          displayText: fallback,
          speechText: formatForSpeech(fallback),
          activeTopicId: null,
          followUpSuggestions: getFollowUpSuggestions(),
          finalState: "success",
        };
      }
      const text = topic.summary;

      return {
        displayText: text,
        speechText: formatForSpeech(text),
        navigateTargetId:
          intent.subject === "owner" ? topic.navigationTarget : undefined,
        activeTopicId: topic.id,
        followUpSuggestions: getFollowUpSuggestions(topic),
        finalState: "success",
      };
    }

    case "explain":
    case "summarize": {
      const topic = getKnowledgeTopic(intent.topicId);
      if (!topic) {
        return {
          displayText: "I couldn't find details on that topic in the portfolio.",
          speechText: "I couldn't find details on that topic in the portfolio.",
          activeTopicId: ctx.activeTopicId,
          followUpSuggestions: getFollowUpSuggestions(),
          finalState: "error",
        };
      }
      return buildTopicAspectResponse(
        topic,
        intent.type,
        intent.shouldNavigate !== false
      );
    }

    case "technologies":
    case "features":
    case "architecture":
    case "implementation":
    case "problem":
    case "results":
    case "challenges":
    case "hackathon":
    case "simulation": {
      const resolvedId = intent.topicId ?? ctx.activeTopicId;
      if (!resolvedId) {
        const promptText =
          intent.type === "technologies"
            ? "Which project or area are you asking about?"
            : "Which project or experience should I explain?";
        return {
          displayText: promptText,
          speechText: formatForSpeech(promptText),
          activeTopicId: null,
          followUpSuggestions: [
            "Explain the loan approval project",
            "Tell me about the voting project",
            "What technologies does he use?",
          ],
          finalState: "error",
        };
      }

      const topic = getKnowledgeTopic(resolvedId);
      if (!topic) {
        return {
          displayText: "I don't have details for that topic in the portfolio.",
          speechText: "I don't have details for that topic in the portfolio.",
          activeTopicId: ctx.activeTopicId,
          followUpSuggestions: getFollowUpSuggestions(),
          finalState: "error",
        };
      }

      return buildTopicAspectResponse(
        topic,
        intent.type,
        "shouldNavigate" in intent ? Boolean(intent.shouldNavigate) : false
      );
    }

    case "compare": {
      const [firstId, secondId] = intent.topicIds;
      const first = getKnowledgeTopic(firstId);
      const second = getKnowledgeTopic(secondId);

      if (!first || !second) {
        const msg = "Please name two projects or topics to compare.";
        return {
          displayText: msg,
          speechText: formatForSpeech(msg),
          activeTopicId: ctx.activeTopicId,
          followUpSuggestions: getFollowUpSuggestions(),
          finalState: "error",
        };
      }

      const text = `${first.title}: ${first.summary} ${second.title}: ${second.summary}`;
      return {
        displayText: text,
        speechText: formatForSpeech(text),
        activeTopicId: first.id,
        followUpSuggestions: [
          `Technologies in ${first.title}`,
          `Technologies in ${second.title}`,
        ],
        finalState: "success",
      };
    }

    case "follow-up": {
      const active = ctx.activeTopicId
        ? getKnowledgeTopic(ctx.activeTopicId)
        : undefined;
      if (!active) {
        const msg = "What would you like to know—projects, skills, or experience?";
        return {
          displayText: msg,
          speechText: formatForSpeech(msg),
          activeTopicId: null,
          followUpSuggestions: getFollowUpSuggestions(),
          finalState: "error",
        };
      }

      const featureHighlight =
        active.features && active.features.length > 0
          ? (() => {
              const items = formatListNaturally(
                active.features.map((f) => lowerFirst(f).replace(/\.$/, ""))
              );
              return active.category === "project"
                ? `It supports ${items}.`
                : `Highlights include ${items}.`;
            })()
          : undefined;

      const techHighlight =
        active.technologies && active.technologies.length > 0
          ? active.category === "project"
            ? `It runs on ${formatListNaturally(active.technologies)}.`
            : active.category === "identity"
            ? `He builds with ${formatListNaturally(active.technologies)}.`
            : `Tools include ${formatListNaturally(active.technologies)}.`
          : undefined;

      const candidates = [
        active.detailedExplanation,
        active.implementation,
        active.architecture,
        active.problemSolved,
        featureHighlight,
        active.results && active.results.length > 0
          ? active.results[0]
          : undefined,
        techHighlight,
      ].filter((c): c is string => Boolean(c));

      const lastSpoken = ctx.lastResponse ?? "";
      const nextChunk = candidates.find(
        (chunk) => !lastSpoken.includes(chunk) && chunk !== lastSpoken
      );

      if (nextChunk) {
        return {
          displayText: nextChunk,
          speechText: formatForSpeech(nextChunk),
          activeTopicId: active.id,
          followUpSuggestions: getFollowUpSuggestions(active),
          finalState: "success",
        };
      }

      const relatedTitles = (active.relatedTopics ?? [])
        .map((id) => getKnowledgeTopic(id)?.title)
        .filter((t): t is string => Boolean(t));

      const closing = `That's the summary for ${active.title}.`;

      return {
        displayText: closing,
        speechText: formatForSpeech(closing),
        activeTopicId: active.id,
        followUpSuggestions:
          relatedTitles.length > 0
            ? relatedTitles.slice(0, 2).map((t) => `Tell me about ${t}`)
            : getFollowUpSuggestions(),
        finalState: "idle",
      };
    }

    case "repeat": {
      if (ctx.lastResponse) {
        return {
          displayText: ctx.lastResponse,
          speechText: formatForSpeech(ctx.lastResponse),
          activeTopicId: ctx.activeTopicId,
          followUpSuggestions: getFollowUpSuggestions(
            ctx.activeTopicId ? getKnowledgeTopic(ctx.activeTopicId) : undefined
          ),
          finalState: "success",
        };
      }
      const msg = "Nothing has been asked yet.";
      return {
        displayText: msg,
        speechText: formatForSpeech(msg),
        activeTopicId: null,
        followUpSuggestions: getFollowUpSuggestions(),
        finalState: "idle",
      };
    }

    case "explain-architecture-node": {
      return generateArchitectureNodeResponse(
        intent.projectId,
        intent.nodeId,
        intent.aspect ?? "overview"
      );
    }

    case "help": {
      const msg =
        "Ask about Musthaba's projects, skills, or experience, or tell me where to navigate.";
      return {
        displayText: msg,
        speechText: formatForSpeech(msg),
        activeTopicId: ctx.activeTopicId,
        followUpSuggestions: getFollowUpSuggestions(),
        finalState: "idle",
      };
    }

    case "clarify": {
      return {
        displayText: intent.message,
        speechText: formatForSpeech(intent.message),
        activeTopicId: ctx.activeTopicId,
        followUpSuggestions: getFollowUpSuggestions(),
        finalState: "error",
      };
    }

    case "unknown":
    default: {
      const msg =
        "I don't have that on the portfolio. Ask about his projects, skills, or experience.";
      return {
        displayText: msg,
        speechText: formatForSpeech(msg),
        activeTopicId: ctx.activeTopicId,
        followUpSuggestions: getFollowUpSuggestions(),
        finalState: "error",
      };
    }
  }
}
