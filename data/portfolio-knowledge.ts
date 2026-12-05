import { projectsData } from "@/data/projects";
import { skillCategories } from "@/data/skills";
import { certificationEntries, journeyEntries } from "@/data/journey";
import {
  getArchitectureStep,
  getProjectArchitecture,
  type ArchitectureConnection,
  type ArchitectureStep,
} from "@/data/project-architectures";

export type KnowledgeCategory =
  | "identity"
  | "project"
  | "skill"
  | "education"
  | "experience"
  | "research"
  | "certification"
  | "achievement"
  | "contact"
  | "career";

export interface KnowledgeTopic {
  id: string;
  title: string;
  category: KnowledgeCategory;

  aliases: string[];
  keywords: string[];

  navigationTarget?: string;

  summary: string;
  detailedExplanation?: string;

  technologies?: string[];
  features?: string[];
  architecture?: string;
  problemSolved?: string;
  implementation?: string;
  challenges?: string[];
  results?: string[];
  hackathon?: string;
  simulationScope?: string;
  relatedTopics?: string[];
}

const PROJECT_KNOWLEDGE_OVERRIDES: Record<
  string,
  Partial<KnowledgeTopic>
> = {
  "loan-approval": {
    summary:
      "Applicant data goes through an XGBoost model, and SHAP explains the lending decision behind FastAPI and React.",
    detailedExplanation:
      "Built with Scikit-Learn, XGBoost, and SHAP over FastAPI, with the approach documented in an IEEE ICPCSN-2026 conference paper.",
    problemSolved:
      "Black-box credit models make it difficult for reviewers or applicants to see why a loan was approved or rejected.",
    implementation:
      "Scikit-Learn and XGBoost score credit risk behind FastAPI endpoints, while SHAP computes per-prediction attributions for React.",
    architecture:
      "Applicant data goes through an ML model, and SHAP explains the lending decision.",
    features: [
      "Real-time credit risk scoring",
      "Per-prediction SHAP feature explanations",
      "Automated preprocessing pipeline",
    ],
    challenges: [
      "Balancing predictive performance with clear feature-level interpretability across financial attributes.",
    ],
    results: [
      "Implemented real-time risk scoring with SHAP explanations and documented the study at IEEE ICPCSN-2026.",
    ],
    relatedTopics: ["ieee-publication", "ai-machine-learning", "decentralized-voting"],
  },
  "decentralized-voting": {
    summary:
      "It runs tamper-resistant digital elections using Ethereum smart contracts, Hardhat tests, and a React Web3 client.",
    detailedExplanation:
      "Instead of a central database, ballots and role-based voter rules execute transparently inside audited Solidity contracts on Ethereum.",
    problemSolved:
      "Centralized voting databases remain vulnerable to tampering, opaque counting, and single points of failure.",
    implementation:
      "Solidity contracts tested via Hardhat manage registration and vote tallying, connected to React through Web3.js.",
    architecture:
      "Voters connect a wallet, pass Solidity access checks, and record ballots immutably on Ethereum.",
    features: [
      "Role-based voter registration",
      "Immutable on-chain ballot storage",
      "Automated smart-contract tallying",
    ],
    results: [
      "Tested end-to-end Ethereum vote casting and automated tallying in Hardhat.",
    ],
    relatedTopics: ["developer-tools", "loan-approval"],
  },
  "technical-debt-predictor": {
    summary:
      "It analyzes Git commit history and code metrics with XGBoost to flag maintainability risks early.",
    detailedExplanation:
      "It extracts longitudinal repository commit churn and complexity signals so teams can catch risky modules before velocity drops.",
    problemSolved:
      "Teams often discover code maintainability decay only after bugs spike or delivery slows down.",
    implementation:
      "A Python pipeline parses Git repository history and feeds structural code signals into an XGBoost classifier.",
    architecture:
      "Git commit history and structural metrics pass through Python feature extractors into XGBoost.",
    features: [
      "Git history feature extraction",
      "Early maintainability hotspot detection",
    ],
    relatedTopics: ["ai-machine-learning", "loan-approval"],
  },
  "voice-delivery-navigation": {
    summary:
      "It helps delivery partners find difficult addresses using voice guidance and shared location memory.",
    detailedExplanation:
      "Built for a hackathon prototype, it pairs simulated delivery journeys with live multilingual guidance and PostgreSQL PostGIS address memory.",
    problemSolved:
      "GPS pins often stop short in the final 100 metres, forcing riders to hunt for gates or call customers repeatedly.",
    implementation:
      "Runs on Next.js, MapLibre, Wispr Flow voice NLU, and PostGIS, with experimental MediaPipe audio classification.",
    architecture:
      "DeliveryVoice checks saved PostGIS landmarks, guides the final 100 metres by voice, and saves confirmed cues.",
    features: [
      "Hands-free voice routing",
      "Shared PostGIS entrance memory",
      "Final 100-metre cue guidance",
    ],
    challenges: [
      "Enforcing parked safety guards before riders record cues and scoping landmarks accurately to each address.",
    ],
    results: [
      "Tested cross-rider PostGIS memory reuse in simulated deliveries; live field validation is still planned.",
    ],
    hackathon:
      "DeliveryVoice was built by Team Next Gen for the Scaler Wispr Flow India Runs on Voice hackathon.",
    simulationScope:
      "Delivery orders, GPS travel, and calls are simulated; voice NLU, PostGIS memory, and parked safety are live, while audio sensing is experimental.",
    relatedTopics: ["frontend-development", "databases", "loan-approval"],
  },
};

const JOURNEY_KNOWLEDGE_OVERRIDES: Record<
  string,
  Partial<KnowledgeTopic>
> = {
  internship: {
    summary:
      "He interned remotely at Innoknowex in early 2026, building React UIs, Node.js APIs, and PostgreSQL queries.",
    detailedExplanation:
      "From January to March 2026, he built Express REST features, tuned SQL retrieval latency, and contributed to pull-request reviews.",
    technologies: ["React", "Node.js", "Express", "REST APIs", "PostgreSQL", "SQL", "Git & GitHub"],
    implementation:
      "He built responsive React views connected to Node.js and Express REST APIs with tuned PostgreSQL queries.",
    results: [
      "Improved database retrieval speed with tuned PostgreSQL queries and shipped features in Agile workflows.",
    ],
    relatedTopics: ["backend-development", "databases", "btech"],
  },
  "ieee-publication": {
    summary:
      "He presented a peer-reviewed paper at IEEE ICPCSN-2026 documenting his Loan Approval System.",
    detailedExplanation:
      "Separate from the software prototype, the conference paper details the credit-scoring pipeline and SHAP interpretability method, earning a Certificate of Presentation.",
    technologies: ["Python", "Scikit-Learn", "XGBoost", "SHAP"],
    results: [
      "Published at IEEE ICPCSN-2026 and awarded an IEEE Certificate of Presentation.",
    ],
    relatedTopics: ["loan-approval", "ai-machine-learning"],
  },
  btech: {
    summary:
      "He completed his B.Tech in IT at Sona College of Technology in 2026.",
    detailedExplanation:
      "Graduating with First Class, he studied algorithms, databases, software engineering, web development, and applied AI.",
    technologies: ["Java", "Python", "TypeScript", "SQL", "DSA", "OOP", "DBMS"],
    results: ["Graduated with First Class in May 2026"],
    relatedTopics: ["internship", "ieee-publication", "skills-overview"],
  },
  "meta-certificate": {
    summary:
      "He earned Coursera's Meta Front-End Developer Certificate in October 2026.",
    detailedExplanation:
      "The coursework covers React component design, responsive layouts, JavaScript, HTML, CSS, and version control.",
    technologies: ["React", "JavaScript", "HTML", "CSS", "Git & GitHub"],
    relatedTopics: ["frontend-development", "hackerrank-certificate"],
  },
  "hackerrank-certificate": {
    summary:
      "He holds HackerRank's Intermediate Problem Solving certification.",
    detailedExplanation:
      "Earned under credential ID B27185333356 for algorithmic problem-solving and data structures.",
    results: ["Verification ID: B27185333356"],
    relatedTopics: ["programming-languages", "btech"],
  },
  "forage-simulation": {
    summary:
      "He completed Walmart's Forage Software Engineering job simulation.",
    detailedExplanation:
      "The program focused on data structures, system architecture, and relational database design.",
    relatedTopics: ["internship", "backend-development"],
  },
};

// Derived project topics
const projectTopics: KnowledgeTopic[] = projectsData.map((project) => {
  const override = PROJECT_KNOWLEDGE_OVERRIDES[project.id] ?? {};
  return {
    id: project.id,
    title: project.name,
    category: "project",
    aliases: [
      project.name.toLowerCase(),
      ...(project.aliases ?? []),
    ],
    keywords: [
      ...(project.keywords ?? []),
      ...project.tech.map((t) => t.toLowerCase()),
    ],
    navigationTarget: project.id,
    summary: override.summary ?? project.shortDescription,
    detailedExplanation:
      override.detailedExplanation ?? project.detailedDescription,
    technologies: override.technologies ?? project.tech,
    features: override.features ?? project.highlights,
    architecture: override.architecture,
    problemSolved: override.problemSolved,
    implementation: override.implementation,
    challenges: override.challenges,
    results: override.results,
    hackathon: override.hackathon,
    simulationScope: override.simulationScope,
    relatedTopics: override.relatedTopics,
  };
});

// Derived skill category topics
const skillCategoryTopics: KnowledgeTopic[] = skillCategories.map((cat) => ({
  id: cat.id,
  title: cat.title,
  category: "skill",
  aliases: [cat.title.toLowerCase(), ...(cat.aliases ?? [])],
  keywords: [
    ...(cat.keywords ?? []),
    ...cat.skills.map((s) => s.name.toLowerCase()),
  ],
  navigationTarget: cat.id,
  summary: `For ${cat.title.toLowerCase()}, he uses ${cat.skills.map((s) => s.name).join(", ")}.`,
  detailedExplanation: cat.subtitle,
  technologies: cat.skills.map((s) => s.name),
  relatedTopics: ["skills-overview"],
}));

// Derived individual skill topics
const individualSkillTopics: KnowledgeTopic[] = skillCategories.flatMap((cat) =>
  cat.skills.map((skill) => ({
    id: skill.id,
    title: skill.name,
    category: "skill",
    aliases: [
      skill.name.toLowerCase(),
      ...(skill.aliases ?? []).map((a) => a.toLowerCase()),
    ],
    keywords: [
      skill.name.toLowerCase(),
      ...(skill.aliases ?? []).map((a) => a.toLowerCase()),
      ...(cat.keywords ?? []),
    ],
    navigationTarget: skill.id,
    summary: `Yes, he works with ${skill.name}.`,
    detailedExplanation: `${skill.name} is part of his ${cat.title.toLowerCase()} stack.`,
    technologies: [skill.name],
    relatedTopics: [cat.id, "skills-overview"],
  }))
);

// Derived journey & certification topics
const journeyTopics: KnowledgeTopic[] = [
  ...journeyEntries,
  ...certificationEntries,
].map((entry) => {
  const override = JOURNEY_KNOWLEDGE_OVERRIDES[entry.id] ?? {};
  const category: KnowledgeCategory =
    entry.kind === "experience"
      ? "experience"
      : entry.kind === "research"
      ? "research"
      : entry.kind === "education"
      ? "education"
      : "certification";

  return {
    id: entry.id,
    title: entry.title,
    category,
    aliases: [entry.title.toLowerCase(), ...(entry.aliases ?? [])],
    keywords: [
      ...(entry.keywords ?? []),
      entry.organization.toLowerCase(),
    ],
    navigationTarget: entry.id,
    summary: override.summary ?? entry.summary,
    detailedExplanation:
      override.detailedExplanation ?? entry.details?.join(" "),
    technologies: override.technologies,
    implementation: override.implementation,
    results: override.results ?? entry.details,
    relatedTopics: override.relatedTopics,
  };
});

// High-level identity, overview, career, and contact topics
const CORE_KNOWLEDGE_TOPICS: KnowledgeTopic[] = [
  {
    id: "assistant-identity",
    title: "Portfolio Assistant",
    category: "identity",
    aliases: [
      "who are you",
      "what are you",
      "your name",
      "introduce yourself",
    ],
    keywords: ["assistant", "orb", "mascot", "bot"],
    summary:
      "I'm Musthaba's portfolio assistant. How can I help?",
    detailedExplanation:
      "Ask me about his projects, technical skills, education, experience, or navigate anywhere on the site.",
    relatedTopics: ["musthaba-identity", "projects-overview", "skills-overview"],
  },
  {
    id: "musthaba-identity",
    title: "Mohamed Musthaba S M",
    category: "identity",
    aliases: [
      "mohamed musthaba",
      "musthaba",
      "who is musthaba",
      "about musthaba",
      "tell me about musthaba",
      "tell me about yourself",
      "what kind of developer is he",
      "engineering background",
      "about",
    ],
    keywords: [
      "musthaba",
      "developer",
      "engineer",
      "background",
      "bio",
      "profile",
      "who",
    ],
    navigationTarget: "about-bio",
    summary:
      "Musthaba is a software developer specializing in full-stack systems, applied AI, and Web3.",
    detailedExplanation:
      "He graduated in B.Tech IT in 2026, interned at Innoknowex, and presented Explainable AI research at IEEE ICPCSN-2026.",
    technologies: [
      "Java",
      "Python",
      "TypeScript",
      "React",
      "Next.js",
      "Node.js",
      "PostgreSQL",
      "Machine Learning",
      "Solidity",
    ],
    relatedTopics: ["internship", "btech", "projects-overview", "career-availability"],
  },
  {
    id: "education-cgpa",
    title: "Academic CGPA",
    category: "education",
    aliases: [
      "cgpa",
      "what is his cgpa",
      "whats his cgpa",
      "gpa",
      "grades",
      "percentage",
      "marks",
    ],
    keywords: ["cgpa", "gpa", "grades", "percentage", "marks"],
    navigationTarget: "btech",
    summary:
      "His exact CGPA isn't listed on the portfolio, though he graduated with First Class.",
    detailedExplanation:
      "He earned his B.Tech in IT from Sona College of Technology in May 2026.",
    relatedTopics: ["btech", "ieee-publication"],
  },
  {
    id: "projects-overview",
    title: "Selected Projects",
    category: "project",
    aliases: [
      "what projects has he built",
      "projects overview",
      "what has he built",
      "all projects",
      "projects",
    ],
    keywords: ["projects", "built", "applications", "portfolio", "work"],
    navigationTarget: "projects",
    summary:
      "He built an Explainable AI loan system, an Ethereum voting app, a debt predictor, and DeliveryVoice.",
    detailedExplanation:
      "His projects combine FastAPI, XGBoost, and SHAP for financial scoring alongside Solidity contracts and PostGIS voice navigation.",
    features: [
      "Explainable AI Loan Approval System",
      "Decentralized Voting System",
      "AI Technical Debt Predictor",
      "DeliveryVoice hackathon prototype",
    ],
    relatedTopics: ["loan-approval", "decentralized-voting", "technical-debt-predictor", "voice-delivery-navigation"],
  },
  {
    id: "skills-overview",
    title: "Technical Skills & Strengths",
    category: "skill",
    aliases: [
      "what are his technical strengths",
      "what technologies does he use",
      "what programming languages does he know",
      "technical skills",
      "tech stack",
      "skills",
    ],
    keywords: [
      "strengths",
      "skills",
      "technologies",
      "stack",
      "languages",
      "frameworks",
      "databases",
      "core cs",
    ],
    navigationTarget: "skills",
    summary:
      "His core skills are Java, Python, React, Next.js, Node.js, PostgreSQL, and applied ML.",
    detailedExplanation:
      "He also uses TypeScript, REST APIs, FastAPI, Spring Boot, Redis, MongoDB, Solidity, Docker, and Git.",
    technologies: [
      "Java",
      "Python",
      "TypeScript",
      "JavaScript",
      "SQL",
      "Solidity",
      "React",
      "Next.js",
      "Node.js",
      "FastAPI",
      "Spring Boot",
      "PostgreSQL",
      "Docker",
    ],
    relatedTopics: [
      "programming-languages",
      "frontend-development",
      "backend-development",
      "databases",
      "ai-machine-learning",
      "developer-tools",
    ],
  },
  {
    id: "certifications-overview",
    title: "Certifications & Achievements",
    category: "certification",
    aliases: [
      "certifications",
      "certificates",
      "achievements",
      "simulations",
    ],
    keywords: ["certifications", "certificates", "achievements", "meta", "hackerrank", "forage"],
    navigationTarget: "certifications",
    summary:
      "He holds Meta Front-End and HackerRank certifications, a Walmart simulation, and an IEEE conference paper.",
    relatedTopics: ["meta-certificate", "hackerrank-certificate", "forage-simulation", "ieee-publication"],
  },
  {
    id: "career-availability",
    title: "Work Availability",
    category: "career",
    aliases: [
      "is he looking for work",
      "is he available",
      "open to work",
      "job availability",
      "available for opportunities",
    ],
    keywords: ["available", "hiring", "open to work", "opportunities", "job", "role"],
    navigationTarget: "contact",
    summary:
      "Yes, he's open to full-stack, backend, and applied AI engineering roles.",
    relatedTopics: ["hiring-fit", "contact-info", "resume-info"],
  },
  {
    id: "hiring-fit",
    title: "Why Consider Hiring Musthaba",
    category: "career",
    aliases: [
      "why should we hire him",
      "why should we consider hiring him",
      "why hire musthaba",
      "what makes him a good fit",
    ],
    keywords: ["hire", "consider", "fit", "recruiter", "candidate", "value"],
    navigationTarget: "journey",
    summary:
      "He combines a First Class B.Tech IT degree with Innoknowex internship experience, IEEE research, and full-stack projects.",
    detailedExplanation:
      "His work spans React UIs, REST APIs, PostgreSQL tuning, XGBoost pipelines, and Ethereum smart contracts.",
    results: [
      "Shipped React and Node.js features with tuned PostgreSQL queries at Innoknowex",
    ],
    relatedTopics: ["internship", "ieee-publication", "btech", "projects-overview"],
  },
  {
    id: "contact-info",
    title: "Contact Information",
    category: "contact",
    aliases: [
      "how can i contact him",
      "how can i contact you",
      "contact details",
      "contact information",
      "reach him",
    ],
    keywords: ["contact", "email", "github", "linkedin", "reach", "message"],
    navigationTarget: "contact",
    summary:
      "Email him at smmusthaba04@gmail.com, or connect via GitHub and LinkedIn.",
    detailedExplanation:
      "You can also copy his email or open his social profiles from the Contact section.",
    relatedTopics: ["resume-info", "career-availability"],
  },
  {
    id: "resume-info",
    title: "Resume / CV",
    category: "contact",
    aliases: [
      "where can i find his resume",
      "where can i download your resume",
      "resume",
      "cv",
    ],
    keywords: ["resume", "cv", "pdf", "download"],
    navigationTarget: "resume-download",
    summary:
      "You can download his CV directly from the Hero section.",
    relatedTopics: ["contact-info", "btech", "internship"],
  },
];

export const KNOWLEDGE_TOPICS: ReadonlyArray<KnowledgeTopic> = [
  ...CORE_KNOWLEDGE_TOPICS,
  ...projectTopics,
  ...skillCategoryTopics,
  ...individualSkillTopics,
  ...journeyTopics,
];

const KNOWLEDGE_MAP: ReadonlyMap<string, KnowledgeTopic> = new Map(
  KNOWLEDGE_TOPICS.map((topic) => [topic.id, topic])
);

export function getKnowledgeTopic(id: string): KnowledgeTopic | undefined {
  return KNOWLEDGE_MAP.get(id);
}

export interface ArchitectureNodeKnowledge {
  projectId: string;
  projectTitle: string;
  step: ArchitectureStep;
  incoming: Array<{ edge: ArchitectureConnection; node: ArchitectureStep }>;
  outgoing: Array<{ edge: ArchitectureConnection; node: ArchitectureStep }>;
}

export function getArchitectureNodeKnowledge(
  projectId: string,
  nodeId: string
): ArchitectureNodeKnowledge | undefined {
  const arch = getProjectArchitecture(projectId);
  const step = getArchitectureStep(projectId, nodeId);
  if (!arch || !step) return undefined;

  const nodeMap = new Map(arch.nodes.map((n) => [n.id, n]));

  const incoming = arch.edges
    .filter((edge) => edge.target === nodeId)
    .map((edge) => {
      const node = nodeMap.get(edge.source);
      return node ? { edge, node } : null;
    })
    .filter(
      (item): item is { edge: ArchitectureConnection; node: ArchitectureStep } =>
        Boolean(item)
    );

  const outgoing = arch.edges
    .filter((edge) => edge.source === nodeId)
    .map((edge) => {
      const node = nodeMap.get(edge.target);
      return node ? { edge, node } : null;
    })
    .filter(
      (item): item is { edge: ArchitectureConnection; node: ArchitectureStep } =>
        Boolean(item)
    );

  return {
    projectId: arch.projectId,
    projectTitle: arch.title,
    step,
    incoming,
    outgoing,
  };
}
