export type ProjectStatus = "completed" | "in-progress" | "planned";
export type ProjectTier = "featured" | "secondary";

export interface ProjectItem {
  id: string;
  name: string;
  shortDescription: string;
  detailedDescription: string;
  tech: string[];
  images: string[];
  github?: string;
  liveDemo?: string;
  status: ProjectStatus;
  highlights?: string[];
  tier: ProjectTier;
  badge?: string;
  borderColor?: string;
  aliases?: string[];
  keywords?: string[];
  spokenResponse?: string;
}

/**
 * Verified portfolio projects.
 *
 * Future additions (e.g., CodePulse AI, AI Alchemist, Focus Garden) automatically
 * register as voice navigation targets when appended here with verified metadata.
 */
export const projectsData: ProjectItem[] = [
  {
    id: "loan-approval",
    name: "Explainable AI Loan Approval System",
    shortDescription:
      "Credit risk evaluation engine integrating SHAP attribution to make automated loan decisions transparent and auditable.",
    detailedDescription:
      "Addresses black-box interpretability in financial models by pairing XGBoost and Scikit-Learn classifiers with SHAP feature attributions behind a FastAPI and React interface for real-time eligibility assessment.",
    tech: ["XGBoost", "SHAP", "FastAPI", "React"],
    images: ["/project_xai.webp", "/project_xai_2.webp", "/project_xai_3.webp"],
    github: "https://github.com/MusthabaSM/Loan_Approval",
    status: "completed",
    highlights: [
      "Published & presented at IEEE ICPCSN-2026 International Conference",
      "Transparent per-prediction SHAP feature attribution weights",
      "End-to-end preprocessing, risk scoring, and evaluation pipeline",
    ],
    tier: "featured",
    borderColor: "border-blue-500/20",
    aliases: [
      "loan approval",
      "loan approval system",
      "loan prediction",
      "loan prediction project",
      "explainable ai project",
      "explainable ai loan approval",
      "shap project",
      "xai project",
    ],
    keywords: [
      "loan",
      "credit",
      "shap",
      "xai",
      "explainable",
      "approval",
      "xgboost",
      "scikit",
      "fastapi",
    ],
    spokenResponse: "Showing the Loan Approval System.",
  },
  {
    id: "decentralized-voting",
    name: "Decentralized Voting System",
    shortDescription:
      "Ethereum smart-contract election platform providing tamper-resistant ballot recording, role-based access, and automated tallying.",
    detailedDescription:
      "Solves centralized ballot manipulation risks using Solidity smart contracts tested and deployed via Hardhat. Integrates a React and Web3.js interface with wallet-based authentication for verifiable on-chain vote casting and transparent counting.",
    tech: ["Solidity", "Hardhat", "Web3.js", "React"],
    images: [
      "/project_dvs_1.webp",
      "/project_dvs_2.webp",
      "/project_dvs_3.webp",
      "/project_dvs_4.webp",
    ],
    github: "https://github.com/MusthabaSM/Decentralized-Voting-System",
    status: "completed",
    highlights: [
      "Immutable on-chain ballot storage via Ethereum smart contracts",
      "Strict role-based access control for voter registration & elections",
      "Automated, verifiable tallying without central intermediaries",
    ],
    tier: "featured",
    borderColor: "border-black/20 dark:border-white/15",
    aliases: [
      "decentralized voting",
      "decentralized voting system",
      "voting project",
      "voting application",
      "voting app",
      "blockchain project",
      "web3 project",
      "ethereum project",
    ],
    keywords: [
      "voting",
      "vote",
      "election",
      "blockchain",
      "ethereum",
      "solidity",
      "hardhat",
      "smart contract",
      "web3",
      "dapp",
    ],
    spokenResponse: "Showing the Decentralized Voting System.",
  },
  {
    id: "technical-debt-predictor",
    name: "AI Technical Debt Predictor",
    shortDescription:
      "Predictive pipeline analyzing repository commit history and code metrics to surface maintainability risks early.",
    detailedDescription:
      "Extracts longitudinal Git analytics and feeds structural signals into an XGBoost model to identify modules trending toward technical debt and maintainability degradation before production slowdowns.",
    tech: ["Python", "XGBoost"],
    images: [],
    status: "completed",
    highlights: [
      "Repository-level Git history feature extraction",
      "Early detection of maintainability degradation hotspots",
    ],
    tier: "secondary",
    aliases: [
      "technical debt predictor",
      "ai technical debt predictor",
      "technical debt project",
      "debt predictor",
    ],
    keywords: [
      "technical debt",
      "debt",
      "maintainability",
      "git analytics",
      "predictor",
    ],
    spokenResponse: "Showing the Technical Debt Predictor.",
  },
  {
    id: "voice-delivery-navigation",
    name: "Voice-First Delivery Navigation",
    shortDescription: "Intelligent navigation with shared location memory.",
    detailedDescription:
      "DeliveryVoice—built for the Scaler × Wispr Flow — India Runs on Voice hackathon under Team Next Gen—helps two-wheeler delivery partners solve the last-100-metre entrance gap with multilingual spoken guidance, simulated delivery journeys, and shared PostgreSQL/PostGIS location memory across riders.",
    tech: ["Next.js", "PostGIS", "MapLibre", "Wispr Flow"],
    images: [],
    status: "completed",
    badge: "Scaler × Wispr Flow Hackathon",
    highlights: [
      "Shared PostGIS location memory carrying entrance & landmark cues from Rider A to Rider B",
      "Hands-free multilingual & code-mixed voice guidance focused on the final 100 metres",
      "Simulated delivery orders, arrival confirmation, parked safety guards & knowledge transfer demo",
    ],
    tier: "secondary",
    aliases: [
      "voice first delivery navigation",
      "delivery navigation",
      "voice navigation project",
      "voice navigation app",
      "delivery app",
      "delivery project",
      "deliveryvoice",
      "delivery voice",
      "last mile delivery",
      "team next gen",
    ],
    keywords: [
      "delivery",
      "navigation",
      "last mile",
      "location memory",
      "shared memory",
      "entrance",
      "landmark",
      "wispr",
      "wispr flow",
      "postgis",
      "maplibre",
      "hackathon",
      "scaler",
      "team next gen",
      "deliveryvoice",
    ],
    spokenResponse: "Showing DeliveryVoice.",
  },
];

export const featuredProjects = projectsData.filter((p) => p.tier === "featured");
export const secondaryProjects = projectsData.filter((p) => p.tier === "secondary");
