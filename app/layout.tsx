import type { Metadata } from "next";
import { Caveat, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import ThemeProvider from "@/components/ThemeProvider";
import BackgroundDecorations from "@/components/BackgroundDecorations";
import CursorOrb from "@/components/ui/cursor-orb";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
});

const siteUrl = "https://musthaba.tech";
const siteTitle = "Mohamed Musthaba S M | Software Developer";
const siteDescription =
  "Portfolio of Mohamed Musthaba S M, a Software Developer specializing in Full-Stack Web Development, Applied AI/ML, and Web3 systems.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: siteTitle,
    template: "%s | Mohamed Musthaba S M",
  },
  description: siteDescription,
  applicationName: "Mohamed Musthaba S M Portfolio",
  authors: [{ name: "Mohamed Musthaba S M", url: siteUrl }],
  creator: "Mohamed Musthaba S M",
  publisher: "Mohamed Musthaba S M",
  keywords: [
    "Mohamed Musthaba S M",
    "Musthaba",
    "Software Developer",
    "Full-Stack Developer",
    "Applied AI",
    "Machine Learning",
    "Explainable AI",
    "Web3",
    "Next.js",
    "React",
    "TypeScript",
    "Portfolio",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    title: siteTitle,
    description: siteDescription,
    siteName: "Mohamed Musthaba S M",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Mohamed Musthaba S M — Software Developer Portfolio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: ["/og-image.png"],
  },
  icons: {
    icon: "/favicon.ico",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": `${siteUrl}/#person`,
      name: "Mohamed Musthaba S M",
      alternateName: ["Musthaba", "Mohamed Musthaba"],
      jobTitle: "Software Developer",
      description:
        "Software Developer focused on Full-Stack Development, Applied AI/ML, and Web3 applications.",
      url: siteUrl,
      image: `${siteUrl}/profile2_nobg.webp`,
      alumniOf: {
        "@type": "CollegeOrUniversity",
        name: "Sona College of Technology",
      },
      sameAs: [
        "https://github.com/MusthabaSM",
        "https://linkedin.com/in/mohamed-musthaba",
      ],
      knowsAbout: [
        "Software Development",
        "Full-Stack Development",
        "Applied AI",
        "Machine Learning",
        "Explainable AI",
        "Web3",
        "Blockchain Development",
        "Java",
        "Python",
        "TypeScript",
        "JavaScript",
        "SQL",
        "Solidity",
        "React",
        "Next.js",
        "Node.js",
        "PostgreSQL",
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      url: siteUrl,
      name: siteTitle,
      description: siteDescription,
      publisher: {
        "@id": `${siteUrl}/#person`,
      },
      inLanguage: "en-US",
    },
    {
      "@type": "ProfilePage",
      "@id": `${siteUrl}/#profilepage`,
      url: siteUrl,
      name: siteTitle,
      isPartOf: {
        "@id": `${siteUrl}/#website`,
      },
      about: {
        "@id": `${siteUrl}/#person`,
      },
      mainEntity: {
        "@id": `${siteUrl}/#person`,
      },
      inLanguage: "en-US",
    },
  ],
};

const INITIAL_SCROLL_RESET_SCRIPT = `(function(){try{if("scrollRestoration"in window.history){window.history.scrollRestoration="manual";}var e=window.performance&&window.performance.getEntriesByType?window.performance.getEntriesByType("navigation"):[];var t=e&&e.length>0?e[0].type:"";var r=t==="reload"||(!t&&window.performance&&window.performance.navigation&&window.performance.navigation.type===1);var h=window.location.hash;if(r&&h){window.history.replaceState(null,"",window.location.pathname+window.location.search);h="";}if(r||!h||h==="#top"){window.scrollTo(0,0);}}catch(err){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${caveat.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: INITIAL_SCROLL_RESET_SCRIPT,
          }}
        />
      </head>
      <body>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-full focus:bg-blue-600 focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg focus:outline-none"
        >
          Skip to main content
        </a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd),
          }}
        />
        <div className="bg-grid" aria-hidden="true" />
        <BackgroundDecorations />
        <ThemeProvider>
          {children}
          <CursorOrb />
        </ThemeProvider>
      </body>
    </html>
  );
}
