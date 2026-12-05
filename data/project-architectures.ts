export type ArchitectureNodeKind =
  | "input"
  | "frontend"
  | "backend"
  | "database"
  | "processing"
  | "ai"
  | "blockchain"
  | "security"
  | "integration"
  | "output";

export type ArchitectureFidelity = "verified" | "conceptual";

export interface ArchitectureStep {
  id: string;
  title: string;
  kind: ArchitectureNodeKind;

  summary: string;
  explanation: string;
  technicalDetails?: string;
  inputsSummary: string;
  outputsSummary: string;

  technologies?: string[];
  aliases?: string[];

  position: {
    x: number;
    y: number;
  };
}

export interface ArchitectureConnection {
  id: string;
  source: string;
  target: string;
  label?: string;
  sourceHandle?: "bottom-source";
  targetHandle?: "bottom-target";
  variant?: "default" | "feedback";
}

export interface ProjectArchitecture {
  projectId: string;
  title: string;
  description: string;
  fidelity: ArchitectureFidelity;
  fidelityLabel: string;

  nodes: ArchitectureStep[];
  edges: ArchitectureConnection[];

  walkthroughOrder: string[];
}

export const PROJECT_ARCHITECTURES: ReadonlyArray<ProjectArchitecture> = [
  {
    projectId: "loan-approval",
    title: "Explainable AI Loan Approval System",
    description:
      "End-to-end credit risk evaluation pairing Scikit-Learn and XGBoost classification with parallel SHAP feature attributions behind a FastAPI and React interface.",
    fidelity: "verified",
    fidelityLabel: "Verified System Architecture",
    nodes: [
      {
        id: "loan-applicant-ui",
        title: "Applicant Interface",
        kind: "frontend",
        summary:
          "Collects applicant details and presents transparent loan decisions.",
        explanation:
          "Built with React to capture applicant financial parameters and present returned credit risk predictions alongside clear per-feature explanations.",
        technicalDetails:
          "Provides real-time eligibility feedback rather than an opaque approve or reject label.",
        inputsSummary: "Applicant profile parameters and eligibility request",
        outputsSummary:
          "Structured application payload sent to FastAPI; rendered eligibility decision and SHAP breakdown",
        technologies: ["React"],
        aliases: [
          "applicant interface",
          "react ui",
          "frontend",
          "client",
          "user interface",
          "ui",
          "form",
        ],
        position: { x: 0, y: 120 },
      },
      {
        id: "loan-backend-processing",
        title: "Backend and Data Processing",
        kind: "backend",
        summary:
          "Handles FastAPI requests and prepares clean features for evaluation.",
        explanation:
          "Exposes REST endpoints via FastAPI to receive applicant records and execute automated Python preprocessing so input fields align with the trained classifier schema.",
        technicalDetails:
          "Connects the React interface to the Python runtime as part of the end-to-end preprocessing, risk scoring, and evaluation pipeline (using Pandas and NumPy during workflow evaluation).",
        inputsSummary: "Applicant attributes submitted from the React UI",
        outputsSummary:
          "Normalized feature vector forwarded in parallel to ML prediction and SHAP attribution",
        technologies: ["FastAPI", "Python"],
        aliases: [
          "backend and data processing",
          "backend",
          "fastapi",
          "api",
          "rest api",
          "server",
          "preprocessing",
          "data processing",
          "cleaning",
          "pipeline",
        ],
        position: { x: 300, y: 120 },
      },
      {
        id: "loan-ml-prediction",
        title: "Machine Learning Prediction",
        kind: "ai",
        summary:
          "Scores credit risk and loan eligibility with Scikit-Learn and XGBoost.",
        explanation:
          "Evaluates normalized applicant feature vectors through trained Scikit-Learn and XGBoost classifiers to predict loan approval probability and risk tier.",
        technicalDetails:
          "Evaluated locally across credit features and documented in an IEEE ICPCSN-2026 conference paper.",
        inputsSummary: "Normalized applicant feature vector from Python processing",
        outputsSummary: "Predicted credit risk score and eligibility outcome",
        technologies: ["Scikit-Learn", "XGBoost", "Python"],
        aliases: [
          "machine learning prediction",
          "machine learning",
          "ml model",
          "xgboost",
          "scikit learn",
          "classifier",
          "model",
        ],
        position: { x: 600, y: 20 },
      },
      {
        id: "loan-explainable-ai",
        title: "Explainable AI",
        kind: "ai",
        summary:
          "Computes per-prediction SHAP feature weights explaining each outcome.",
        explanation:
          "Applies SHAP attribution over the applicant feature vector and trained classifier context to quantify how individual factors push a loan decision positively or negatively.",
        technicalDetails:
          "Addresses black-box interpretability limitations so reviewers and applicants can audit why an eligibility result occurred.",
        inputsSummary:
          "Normalized applicant feature vector evaluated against trained model context",
        outputsSummary: "Per-prediction SHAP feature attribution weights",
        technologies: ["SHAP", "Python"],
        aliases: [
          "explainable ai",
          "shap",
          "shap attribution",
          "shap explainer",
          "xai explainer",
          "attribution",
          "interpretability",
          "explainer",
        ],
        position: { x: 600, y: 220 },
      },
      {
        id: "loan-transparent-decision",
        title: "Transparent Loan Decision",
        kind: "output",
        summary:
          "Combines predicted risk and SHAP explanations for auditable review.",
        explanation:
          "Merges the classifier eligibility prediction with per-feature SHAP weights into a unified response delivered through FastAPI to the React client.",
        inputsSummary:
          "Credit risk prediction from ML models and attribution weights from SHAP",
        outputsSummary:
          "Auditable eligibility recommendation and feature explanations in React",
        technologies: ["FastAPI", "React", "SHAP"],
        aliases: [
          "transparent loan decision",
          "auditable decision",
          "output",
          "decision",
          "result",
          "eligibility",
        ],
        position: { x: 900, y: 120 },
      },
    ],
    edges: [
      {
        id: "loan-e1",
        source: "loan-applicant-ui",
        target: "loan-backend-processing",
        label: "Request",
      },
      {
        id: "loan-e2",
        source: "loan-backend-processing",
        target: "loan-ml-prediction",
        label: "Features",
      },
      {
        id: "loan-e3",
        source: "loan-backend-processing",
        target: "loan-explainable-ai",
        label: "Features",
      },
      {
        id: "loan-e4",
        source: "loan-ml-prediction",
        target: "loan-transparent-decision",
        label: "Prediction",
      },
      {
        id: "loan-e5",
        source: "loan-explainable-ai",
        target: "loan-transparent-decision",
        label: "SHAP weights",
      },
    ],
    walkthroughOrder: [
      "loan-applicant-ui",
      "loan-backend-processing",
      "loan-ml-prediction",
      "loan-explainable-ai",
      "loan-transparent-decision",
    ],
  },
  {
    projectId: "decentralized-voting",
    title: "Decentralized Voting System",
    description:
      "Ethereum voting dApp connecting a React and Tailwind CSS interface over Web3.js to Solidity smart contracts compiled and tested with Hardhat.",
    fidelity: "verified",
    fidelityLabel: "Verified System Architecture",
    nodes: [
      {
        id: "voting-voter-ui",
        title: "Voter Interface",
        kind: "frontend",
        summary:
          "Renders ballot choices, wallet connection controls, and election counts.",
        explanation:
          "Built with React and Tailwind CSS to present candidates, voter registration status, and real-time on-chain election results.",
        inputsSummary: "Participant ballot selection and election navigation",
        outputsSummary:
          "Unsigned ballot intent routed to wallet interaction; rendered election results",
        technologies: ["React", "Tailwind CSS"],
        aliases: [
          "voter interface",
          "frontend",
          "react ui",
          "tailwind",
          "client",
          "interface",
          "ui",
        ],
        position: { x: 0, y: 100 },
      },
      {
        id: "voting-wallet-interaction",
        title: "Wallet and Identity Interaction",
        kind: "integration",
        summary:
          "Authenticates voters via blockchain wallets and signs contract calls.",
        explanation:
          "Bridges the React client with Ethereum using Web3.js for wallet-based identity verification, transaction signing, and contract state queries.",
        inputsSummary: "Voter UI actions and wallet signature confirmation",
        outputsSummary: "Signed Ethereum transactions and RPC state reads",
        technologies: ["Web3.js", "Ethereum"],
        aliases: [
          "wallet and identity interaction",
          "web3",
          "web3js",
          "wallet",
          "authentication",
          "identity",
          "bridge",
        ],
        position: { x: 300, y: 100 },
      },
      {
        id: "voting-contract-validation",
        title: "Smart Contract Validation",
        kind: "security",
        summary:
          "Enforces role-based permissions and voter eligibility rules on-chain.",
        explanation:
          "Validates administrator permissions, registered voter eligibility, and single-vote constraints inside Solidity contract guards rather than a central backend.",
        technicalDetails:
          "Prevents unauthorized accounts from altering election setup or casting duplicate ballots.",
        inputsSummary: "Signed wallet address and contract invocation from Web3.js",
        outputsSummary: "Authorized ballot transaction approved for recording",
        technologies: ["Solidity", "Ethereum"],
        aliases: [
          "smart contract validation",
          "access control",
          "rbac",
          "security",
          "voter registration",
          "permissions",
          "validation",
        ],
        position: { x: 600, y: 100 },
      },
      {
        id: "voting-blockchain-recording",
        title: "Blockchain Vote Recording",
        kind: "blockchain",
        summary:
          "Commits verified ballots immutably into Ethereum smart-contract state.",
        explanation:
          "Stores cast votes permanently on Ethereum without central intermediaries or modifiable databases, eliminating single points of tampering.",
        technicalDetails:
          "Smart contracts compiled and tested with Hardhat prior to deployment.",
        inputsSummary: "Validated voter selection from contract access checks",
        outputsSummary: "Immutable on-chain ballot record on Ethereum",
        technologies: ["Solidity", "Ethereum", "Hardhat"],
        aliases: [
          "blockchain vote recording",
          "smart contract",
          "solidity",
          "ethereum contract",
          "blockchain contract",
          "hardhat",
          "ballot",
        ],
        position: { x: 900, y: 100 },
      },
      {
        id: "voting-election-results",
        title: "Election Results",
        kind: "output",
        summary:
          "Tallies recorded votes automatically on-chain for transparent audit.",
        explanation:
          "Computes verifiable candidate totals directly from immutable smart-contract state and exposes results back to the React interface via Web3.js.",
        inputsSummary: "Immutable ballot ledger stored in the Solidity contract",
        outputsSummary: "Verified live election counts displayed in React",
        technologies: ["Ethereum", "Web3.js", "React"],
        aliases: [
          "election results",
          "tally",
          "tallying",
          "counting",
          "results",
          "output",
        ],
        position: { x: 1200, y: 100 },
      },
    ],
    edges: [
      {
        id: "vote-e1",
        source: "voting-voter-ui",
        target: "voting-wallet-interaction",
        label: "Ballot action",
      },
      {
        id: "vote-e2",
        source: "voting-wallet-interaction",
        target: "voting-contract-validation",
        label: "Signed tx",
      },
      {
        id: "vote-e3",
        source: "voting-contract-validation",
        target: "voting-blockchain-recording",
        label: "Verified vote",
      },
      {
        id: "vote-e4",
        source: "voting-blockchain-recording",
        target: "voting-election-results",
        label: "On-chain tally",
      },
    ],
    walkthroughOrder: [
      "voting-voter-ui",
      "voting-wallet-interaction",
      "voting-contract-validation",
      "voting-blockchain-recording",
      "voting-election-results",
    ],
  },
  {
    projectId: "technical-debt-predictor",
    title: "AI Technical Debt Predictor",
    description:
      "Predictive ML pipeline analyzing repository commit history and structural code metrics with XGBoost to surface maintainability risks early.",
    fidelity: "conceptual",
    fidelityLabel: "Conceptual Workflow",
    nodes: [
      {
        id: "debt-source-input",
        title: "Source Code Input",
        kind: "input",
        summary:
          "Supplies repository commit history and source module change logs.",
        explanation:
          "Provides longitudinal version-control history and file evolution records from the target software repository.",
        inputsSummary: "Git repository commit records and module change history",
        outputsSummary: "Historical commit and file change feed for analysis",
        technologies: ["Git Analytics"],
        aliases: [
          "source code input",
          "input",
          "git",
          "repository",
          "commits",
          "commit history",
        ],
        position: { x: 0, y: 100 },
      },
      {
        id: "debt-code-analysis",
        title: "Code Analysis",
        kind: "processing",
        summary:
          "Extracts Git analytics, code churn, and structural metrics in Python.",
        explanation:
          "Processes longitudinal repository history and code indicators in Python to build quantitative features reflecting module churn and maintainability trends.",
        inputsSummary: "Raw repository commit history and file diffs",
        outputsSummary: "Structured module-level engineering metrics",
        technologies: ["Python", "Git Analytics"],
        aliases: [
          "code analysis",
          "extraction",
          "git analytics",
          "processing",
          "metrics",
          "features",
        ],
        position: { x: 310, y: 100 },
      },
      {
        id: "debt-assessment",
        title: "Technical Debt Assessment",
        kind: "ai",
        summary:
          "Scores software modules using an XGBoost maintainability classifier.",
        explanation:
          "Evaluates extracted structural Git signals with a predictive XGBoost model to estimate which code modules are trending toward technical debt.",
        inputsSummary: "Module-level Git analytics features from code analysis",
        outputsSummary: "Predicted technical debt risk scores per module",
        technologies: ["XGBoost", "Python"],
        aliases: [
          "technical debt assessment",
          "xgboost",
          "machine learning",
          "model",
          "ai",
          "predictor",
          "assessment",
        ],
        position: { x: 620, y: 100 },
      },
      {
        id: "debt-risk-results",
        title: "Maintainability Hotspots",
        kind: "output",
        summary:
          "Highlights high-risk modules early before production velocity drops.",
        explanation:
          "Surfaces prioritized maintainability risk hotspots from model predictions so teams can inspect degrading modules before bugs or slowdowns compound.",
        inputsSummary: "Risk scores across analyzed repository modules",
        outputsSummary: "Flagged maintainability hotspots for developer review",
        technologies: ["XGBoost", "Git Analytics"],
        aliases: [
          "maintainability hotspots",
          "results and recommendations",
          "hotspots",
          "output",
          "risk",
          "warnings",
          "maintainability",
        ],
        position: { x: 930, y: 100 },
      },
    ],
    edges: [
      {
        id: "debt-e1",
        source: "debt-source-input",
        target: "debt-code-analysis",
        label: "Commit logs",
      },
      {
        id: "debt-e2",
        source: "debt-code-analysis",
        target: "debt-assessment",
        label: "Code signals",
      },
      {
        id: "debt-e3",
        source: "debt-assessment",
        target: "debt-risk-results",
        label: "Risk scores",
      },
    ],
    walkthroughOrder: [
      "debt-source-input",
      "debt-code-analysis",
      "debt-assessment",
      "debt-risk-results",
    ],
  },
  {
    projectId: "voice-delivery-navigation",
    title: "Voice-First Delivery Navigation (DeliveryVoice)",
    description:
      "Team Next Gen prototype for Scaler × Wispr Flow — India Runs on Voice combining MapLibre voice navigation, simulated last-mile orders, and reusable PostGIS shared location memory across delivery partners.",
    fidelity: "verified",
    fidelityLabel: "Verified Prototype Architecture (Simulated Journeys)",
    nodes: [
      {
        id: "delivery-order",
        title: "Delivery Order",
        kind: "input",
        summary:
          "Initializes a simulated delivery order and normalizes its destination.",
        explanation:
          "Starts the demonstration journey in the Next.js and TypeScript workspace using simulated order records, normalizing address text and shifted map pins to resolve the canonical destination scope.",
        technicalDetails:
          "Order dispatch is simulated for the hackathon prototype rather than connected to live fleet feeds; destination address matching and spatial scoping are implemented.",
        inputsSummary: "Simulated order selection and rider language preference",
        outputsSummary:
          "Scoped destination key and route corridor for memory lookup",
        technologies: ["Next.js", "TypeScript"],
        aliases: [
          "order",
          "delivery order",
          "dispatch",
          "simulated order",
          "input",
          "address",
          "address matching",
          "pin",
          "destination",
          "identification",
        ],
        position: { x: 0, y: 30 },
      },
      {
        id: "delivery-shared-intelligence",
        title: "Shared Location Intelligence",
        kind: "database",
        summary:
          "Retrieves saved landmarks and entrance notes scoped to the destination.",
        explanation:
          "Queries shared PostgreSQL/PostGIS storage for previously recorded corridor landmarks, final turns, and address-specific entrance instructions.",
        technicalDetails:
          "Shared approach landmarks are reused along compatible route corridors while private entrance notes remain strictly isolated to matched destinations inside Docker Compose PostgreSQL/PostGIS.",
        inputsSummary: "Canonical destination key and route corridor context",
        outputsSummary:
          "Saved landmarks, final turns, and address-scoped entrance cues",
        technologies: ["PostgreSQL", "PostGIS", "Docker"],
        aliases: [
          "shared location intelligence",
          "memory lookup",
          "lookup",
          "postgis",
          "database",
          "spatial query",
          "location intelligence",
        ],
        position: { x: 310, y: 30 },
      },
      {
        id: "delivery-voice-navigation",
        title: "Voice-Guided Navigation",
        kind: "frontend",
        summary:
          "Delivers multilingual MapLibre routing and final 100-metre spoken cues.",
        explanation:
          "Pairs MapLibre / OpenFreeMap route rendering with Wispr Flow dictation or browser Web Speech input and deterministic English, Tamil, and Hindi NLU to speak final-100-metre gate colours and turns near the destination.",
        technicalDetails:
          "Runs without mandatory paid LLM or TTS APIs; includes a manual Traffic simulator toggle and an experimental local MediaPipe + YAMNet traffic classifier to pause non-essential prompts in heavy traffic.",
        inputsSummary:
          "MapLibre route state, spoken commands, and PostGIS entrance cues",
        outputsSummary:
          "Localized hands-free navigation and final-100-metre arrival cues",
        technologies: ["MapLibre", "Wispr Flow", "Web Speech API"],
        aliases: [
          "voice guided navigation",
          "navigation",
          "voice navigation",
          "map",
          "maplibre",
          "wispr",
          "wispr flow",
          "frontend",
          "final 100 metres",
          "100 metres",
          "100 meters",
          "last stretch",
          "last 100m",
          "entrance guidance",
        ],
        position: { x: 620, y: 30 },
      },
      {
        id: "delivery-confirmation",
        title: "Delivery Confirmation",
        kind: "security",
        summary:
          "Verifies parked safety state and completes the simulated delivery.",
        explanation:
          "Applies rider safety guards so detailed observation recording is unlocked only after confirming the rider is parked, then marks the simulated delivery completed and prompts confirmation.",
        technicalDetails:
          "GPS arrival and order completion are simulated in the prototype without external fleet webhooks, while parked safety gating is actively enforced.",
        inputsSummary: "Simulated arrival near entrance and rider parked confirmation",
        outputsSummary:
          "Completed simulated delivery and unlocked observation session",
        technologies: ["Next.js", "TypeScript"],
        aliases: [
          "delivery confirmation",
          "arrival",
          "arrival confirmation",
          "parked",
          "safety guard",
          "confirmation",
          "completion",
          "delivery completion",
          "finish order",
          "handoff",
        ],
        position: { x: 930, y: 30 },
      },
      {
        id: "delivery-memory-update",
        title: "Location Memory Update",
        kind: "integration",
        summary:
          "Saves confirmed partner observations for future riders across languages.",
        explanation:
          "Extracts spoken landmark and gate cues from Delivery Partner A via deterministic NLU, verifies explicit confirmation, persists them into PostgreSQL/PostGIS, and feeds them back so Delivery Partner B hears them in English, Tamil, or Hindi without calling customers.",
        technicalDetails:
          "Tracks confidence state from single-rider unconfirmed notes to reinforced observations and proves A-to-B cross-language reuse in integration checks.",
        inputsSummary:
          "Confirmed Delivery Partner A observation after completed arrival",
        outputsSummary:
          "Updated PostGIS spatial memory reused by future delivery partners",
        technologies: ["PostgreSQL", "PostGIS", "Wispr Flow"],
        aliases: [
          "location memory update",
          "save knowledge",
          "teach",
          "partner a",
          "delivery partner a",
          "observation",
          "landmark capture",
          "shared memory",
          "shared location memory",
          "storage",
          "memory store",
          "repository",
          "partner b",
          "delivery partner b",
          "future partner",
          "second partner",
          "second rider",
          "reuse",
        ],
        position: { x: 620, y: 260 },
      },
    ],
    edges: [
      {
        id: "del-e1",
        source: "delivery-order",
        target: "delivery-shared-intelligence",
        label: "Destination",
      },
      {
        id: "del-e2",
        source: "delivery-shared-intelligence",
        target: "delivery-voice-navigation",
        label: "Saved cues",
      },
      {
        id: "del-e3",
        source: "delivery-voice-navigation",
        target: "delivery-confirmation",
        label: "At entrance",
      },
      {
        id: "del-e4",
        source: "delivery-confirmation",
        target: "delivery-memory-update",
        label: "Verified note",
        sourceHandle: "bottom-source",
      },
      {
        id: "del-e5",
        source: "delivery-memory-update",
        target: "delivery-shared-intelligence",
        label: "Reused next delivery",
        targetHandle: "bottom-target",
        variant: "feedback",
      },
    ],
    walkthroughOrder: [
      "delivery-order",
      "delivery-shared-intelligence",
      "delivery-voice-navigation",
      "delivery-confirmation",
      "delivery-memory-update",
    ],
  },
];

const ARCHITECTURE_MAP: ReadonlyMap<string, ProjectArchitecture> = new Map(
  PROJECT_ARCHITECTURES.map((arch) => [arch.projectId, arch])
);

export function getProjectArchitecture(
  projectId: string
): ProjectArchitecture | undefined {
  return ARCHITECTURE_MAP.get(projectId);
}

export function getArchitectureStep(
  projectId: string,
  nodeId: string
): ArchitectureStep | undefined {
  return ARCHITECTURE_MAP.get(projectId)?.nodes.find((n) => n.id === nodeId);
}
