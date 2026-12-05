import { generateQrMatrix } from "@/lib/qr-code";

export type ExportFormat = "png" | "pdf" | "vcf";
export type ExportFace = "front" | "back" | "both";
export type ExportThemeChoice = "current" | "silver" | "black";
export type ResolvedCardTheme = "silver" | "black";

export const CONTACT_CARD_INFO = {
  monogram: "MS",
  name: "Mohamed Musthaba S M",
  role: "Software Developer",
  education: "B.Tech Information Technology · 2026",
  availability: "Available for Opportunities",
  devTag: "Dev · ID",
  backBanner: "ZERO TO INFINITY",
  backStamp: "MS · 2026",
  backCallout: "LET'S BUILD SOMETHING TOGETHER.",
  email: "smmusthaba04@gmail.com",
  portfolioUrl: "https://musthaba.tech",
  portfolioDomain: "musthaba.tech",
  resumePath: "/Musthaba_Resume.pdf",
  resumeUrl: "https://musthaba.tech/Musthaba_Resume.pdf",
  githubUrl: "https://github.com/MusthabaSM",
  githubHandle: "@MusthabaSM",
  linkedinUrl: "https://linkedin.com/in/mohamed-musthaba",
  note: "B.Tech Information Technology · 2026",
} as const;

export const CARD_ASPECT_RATIO = 1.586;

export function buildQrSvgPath(url: string): { size: number; pathData: string } {
  const { size, modules } = generateQrMatrix(url);
  const parts: string[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        parts.push(`M${c} ${r}h1v1h-1z`);
      }
    }
  }
  return { size, pathData: parts.join("") };
}

export function getExportFilename(format: ExportFormat, face: ExportFace): string {
  if (format === "vcf") {
    return "Musthaba-Contact.vcf";
  }

  const ext = format === "png" ? "png" : "pdf";
  if (face === "front") {
    return `Musthaba-Business-Card-Front.${ext}`;
  }
  if (face === "back") {
    return `Musthaba-Business-Card-Back.${ext}`;
  }
  return `Musthaba-Business-Card.${ext}`;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadVCardFile(filename = "Musthaba-Contact.vcf"): void {
  const vcfLines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${CONTACT_CARD_INFO.name}`,
    "N:S M;Mohamed Musthaba;;;",
    `TITLE:${CONTACT_CARD_INFO.role}`,
    `EMAIL;TYPE=INTERNET:${CONTACT_CARD_INFO.email}`,
    `URL:${CONTACT_CARD_INFO.portfolioUrl}`,
    `URL;TYPE=GitHub:${CONTACT_CARD_INFO.githubUrl}`,
    `URL;TYPE=LinkedIn:${CONTACT_CARD_INFO.linkedinUrl}`,
    `X-SOCIALPROFILE;type=github:${CONTACT_CARD_INFO.githubUrl}`,
    `X-SOCIALPROFILE;type=linkedin:${CONTACT_CARD_INFO.linkedinUrl}`,
    `NOTE:${CONTACT_CARD_INFO.note}`,
    "END:VCARD",
  ];

  const blob = new Blob([`${vcfLines.join("\r\n")}\r\n`], {
    type: "text/vcard;charset=utf-8",
  });
  triggerBlobDownload(blob, filename);
}
