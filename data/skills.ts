export type SkillIconKey =
  | "java"
  | "python"
  | "javascript"
  | "typescript"
  | "sql"
  | "solidity"
  | "react"
  | "nextjs"
  | "html"
  | "css"
  | "tailwind"
  | "nodejs"
  | "rest"
  | "fastapi"
  | "springboot"
  | "postgresql"
  | "mysql"
  | "redis"
  | "mongodb"
  | "ml"
  | "xai"
  | "scikitlearn"
  | "blockchain"
  | "git"
  | "docker";

export interface SkillItem {
  id: string;
  name: string;
  iconKey: SkillIconKey;
  aliases?: string[];
}

export interface SkillCategory {
  id: string;
  title: string;
  subtitle: string;
  aliases?: string[];
  keywords?: string[];
  spokenResponse?: string;
  skills: SkillItem[];
}

export const skillCategories: SkillCategory[] = [
  {
    id: "programming-languages",
    title: "Programming Languages",
    subtitle: "Core typed, scripting, query, and smart-contract languages.",
    aliases: [
      "programming languages",
      "coding languages",
      "languages",
    ],
    keywords: ["programming", "language", "languages", "coding"],
    spokenResponse: "Showing programming languages.",
    skills: [
      { id: "skill-java", name: "Java", iconKey: "java" },
      { id: "skill-python", name: "Python", iconKey: "python" },
      { id: "skill-typescript", name: "TypeScript", iconKey: "typescript", aliases: ["ts"] },
      { id: "skill-javascript", name: "JavaScript", iconKey: "javascript", aliases: ["js"] },
      { id: "skill-sql", name: "SQL", iconKey: "sql" },
      { id: "skill-solidity", name: "Solidity", iconKey: "solidity" },
    ],
  },
  {
    id: "frontend-development",
    title: "Frontend Development",
    subtitle: "Component architectures, SSR interfaces, and accessible styling.",
    aliases: [
      "frontend",
      "frontend development",
      "frontend skills",
      "frontend technologies",
      "ui technologies",
    ],
    keywords: ["frontend", "front end", "ui", "client"],
    spokenResponse: "Showing frontend technologies.",
    skills: [
      { id: "skill-react", name: "React", iconKey: "react", aliases: ["reactjs", "react js"] },
      { id: "skill-nextjs", name: "Next.js", iconKey: "nextjs", aliases: ["nextjs", "next js", "next"] },
      { id: "skill-html", name: "HTML", iconKey: "html", aliases: ["html5"] },
      { id: "skill-css", name: "CSS", iconKey: "css", aliases: ["css3"] },
      { id: "skill-tailwind-css", name: "Tailwind CSS", iconKey: "tailwind", aliases: ["tailwind"] },
    ],
  },
  {
    id: "backend-development",
    title: "Backend Development",
    subtitle: "Scalable RESTful services and API orchestration.",
    aliases: [
      "backend",
      "backend development",
      "backend skills",
      "backend technologies",
      "server side",
    ],
    keywords: ["backend", "back end", "server", "api", "apis"],
    spokenResponse: "Showing backend technologies.",
    skills: [
      { id: "skill-nodejs", name: "Node.js", iconKey: "nodejs", aliases: ["nodejs", "node js", "node"] },
      { id: "skill-rest-apis", name: "REST APIs", iconKey: "rest", aliases: ["rest api", "rest", "restful apis"] },
      { id: "skill-fastapi", name: "FastAPI", iconKey: "fastapi", aliases: ["fast api"] },
      { id: "skill-spring-boot", name: "Spring Boot", iconKey: "springboot", aliases: ["springboot", "spring"] },
    ],
  },
  {
    id: "databases",
    title: "Databases & Data",
    subtitle: "Relational schema design, caching, and document stores.",
    aliases: [
      "databases",
      "database skills",
      "databases and data",
      "data management",
    ],
    keywords: ["database", "databases", "db", "storage", "cache"],
    spokenResponse: "Showing databases and storage.",
    skills: [
      { id: "skill-postgresql", name: "PostgreSQL", iconKey: "postgresql", aliases: ["postgres"] },
      { id: "skill-mysql", name: "MySQL", iconKey: "mysql", aliases: ["my sql"] },
      { id: "skill-redis", name: "Redis", iconKey: "redis" },
      { id: "skill-mongodb", name: "MongoDB", iconKey: "mongodb", aliases: ["mongo"] },
    ],
  },
  {
    id: "ai-machine-learning",
    title: "AI & Machine Learning",
    subtitle: "Predictive modeling and transparent model interpretability.",
    aliases: [
      "ai and machine learning",
      "machine learning skills",
      "ai skills",
      "ml skills",
      "artificial intelligence",
    ],
    keywords: ["machine learning", "ai", "ml", "modeling", "interpretability"],
    spokenResponse: "Showing AI and ML skills.",
    skills: [
      { id: "skill-machine-learning", name: "Machine Learning", iconKey: "ml", aliases: ["ml"] },
      { id: "skill-explainable-ai", name: "Explainable AI", iconKey: "xai", aliases: ["xai"] },
      { id: "skill-scikit-learn", name: "Scikit-Learn", iconKey: "scikitlearn", aliases: ["sklearn", "scikit learn"] },
    ],
  },
  {
    id: "developer-tools",
    title: "Web3 & Developer Tools",
    subtitle: "Decentralized systems, containerization, and version control.",
    aliases: [
      "developer tools",
      "web3 and developer tools",
      "web3 skills",
      "devops tools",
    ],
    keywords: ["tools", "developer tools", "web3", "blockchain", "devops"],
    spokenResponse: "Showing Web3 and dev tools.",
    skills: [
      {
        id: "skill-blockchain-development",
        name: "Blockchain Development",
        iconKey: "blockchain",
        aliases: ["blockchain", "web3"],
      },
      { id: "skill-git-github", name: "Git & GitHub", iconKey: "git", aliases: ["git", "github"] },
      { id: "skill-docker", name: "Docker", iconKey: "docker" },
    ],
  },
];
