export type JourneyKind = "experience" | "research" | "education" | "certification";

export interface JourneyEntry {
  id: string;
  parentId: "experience" | "research" | "education" | "certifications";
  kind: JourneyKind;
  period: string;
  title: string;
  organization: string;
  location?: string;
  summary: string;
  details?: string[];
  badge?: string;
  credentialId?: string;
  credentialUrl?: string;
  aliases?: string[];
  keywords?: string[];
  spokenResponse?: string;
}

export const journeyEntries: JourneyEntry[] = [
  {
    id: "internship",
    parentId: "experience",
    kind: "experience",
    period: "Jan 2026 – Mar 2026",
    title: "Web Development Intern",
    organization: "Innoknowex",
    location: "Remote",
    summary:
      "Built web application features using React and Node.js Express REST APIs in Agile pull-request workflows.",
    details: [
      "Designed PostgreSQL schemas and tuned SQL queries to improve retrieval latency.",
      "Participated in GitHub code reviews and manual testing cycles.",
    ],
    aliases: [
      "internship",
      "web development internship",
      "internship experience",
      "innoknowex",
      "innoknowvex",
      "where did you intern",
      "where did you work",
    ],
    keywords: ["intern", "internship", "work", "innoknowex", "experience"],
    spokenResponse: "Showing his Innoknowex internship.",
  },
  {
    id: "ieee-publication",
    parentId: "research",
    kind: "research",
    period: "Dec 2025 – Mar 2026",
    title: "Peer-Reviewed Research Paper & Presentation",
    organization: "IEEE ICPCSN-2026 International Conference",
    badge: "IEEE Publication",
    summary:
      "Published and presented a peer-reviewed conference paper at IEEE ICPCSN-2026 documenting the Explainable AI Loan Approval System.",
    details: [
      "Awarded IEEE Certificate of Presentation – ICPCSN-2026 International Conference.",
    ],
    aliases: [
      "ieee publication",
      "ieee paper",
      "research paper",
      "icpcsn",
      "conference paper",
      "publication",
    ],
    keywords: ["ieee", "paper", "research", "publication", "conference", "icpcsn"],
    spokenResponse: "Showing his IEEE paper.",
  },
  {
    id: "btech",
    parentId: "education",
    kind: "education",
    period: "2022 – May 2026",
    title: "Bachelor of Technology (B.Tech) in Information Technology",
    organization: "Sona College of Technology",
    location: "Salem, TN",
    badge: "First Class",
    summary:
      "Completed undergraduate engineering coursework across algorithms, database systems, distributed computing, and software architecture.",
    aliases: [
      "btech",
      "b tech",
      "degree",
      "sona college",
      "sona college of technology",
      "where did you study",
      "college",
    ],
    keywords: ["btech", "bachelor", "degree", "college", "sona", "study", "graduated"],
    spokenResponse: "Showing his B.Tech education.",
  },
];

export const certificationEntries: JourneyEntry[] = [
  {
    id: "meta-certificate",
    parentId: "certifications",
    kind: "certification",
    period: "October 21, 2026",
    title: "Meta Front-End Developer Professional Certificate",
    organization: "Meta via Coursera",
    credentialId: "NAH1C8J3ES4Z",
    credentialUrl: "https://coursera.org/verify/professional-cert/NAH1C8J3ES4Z",
    summary:
      "Comprehensive front-end engineering curriculum covering React, responsive UI design, JavaScript, and version control.",
    aliases: [
      "meta certificate",
      "meta certification",
      "meta front end developer",
      "coursera certificate",
      "meta via coursera",
    ],
    keywords: [
      "meta",
      "coursera",
      "meta via coursera",
      "front end certificate",
      "meta certificate",
      "nah1c8j3es4z",
    ],
    spokenResponse: "Showing his Meta certificate.",
  },
  {
    id: "hackerrank-certificate",
    parentId: "certifications",
    kind: "certification",
    period: "Verified",
    title: "Problem Solving (Intermediate) Certification",
    organization: "HackerRank",
    credentialId: "B27185333356",
    summary:
      "Validated algorithmic problem-solving and data-structure proficiency.",
    aliases: [
      "hackerrank certificate",
      "hackerrank certification",
      "problem solving certificate",
      "hackerrank",
    ],
    keywords: ["hackerrank", "problem solving", "intermediate certification"],
    spokenResponse: "Showing his HackerRank certification.",
  },
  {
    id: "forage-simulation",
    parentId: "certifications",
    kind: "certification",
    period: "Completed",
    title: "Advanced Software Engineering Job Simulation",
    organization: "Forage / Walmart",
    summary:
      "Practical software engineering simulation covering data structures, software architecture, and database design.",
    aliases: [
      "forage simulation",
      "walmart simulation",
      "job simulation",
      "walmart certificate",
    ],
    keywords: ["forage", "walmart", "simulation"],
    spokenResponse: "Showing the Walmart simulation.",
  },
];
