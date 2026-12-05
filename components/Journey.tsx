import {
  FiAward,
  FiBookOpen,
  FiBriefcase,
  FiExternalLink,
  FiFileText,
} from "react-icons/fi";
import {
  journeyEntries,
  certificationEntries,
  type JourneyEntry,
  type JourneyKind,
} from "@/data/journey";

function getKindMeta(kind: JourneyKind) {
  switch (kind) {
    case "experience":
      return {
        label: "Experience",
        Icon: FiBriefcase,
        pillClass:
          "bg-blue-50 text-[#2563EB] border-blue-200/80 dark:bg-blue-500/10 dark:text-[#60A5FA] dark:border-blue-500/20",
      };
    case "research":
      return {
        label: "Research",
        Icon: FiFileText,
        pillClass:
          "bg-slate-100 text-slate-700 border-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:border-white/10",
      };
    case "education":
      return {
        label: "Education",
        Icon: FiBookOpen,
        pillClass:
          "bg-slate-100 text-slate-700 border-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:border-white/10",
      };
    case "certification":
      return {
        label: "Certification",
        Icon: FiAward,
        pillClass:
          "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20",
      };
  }
}

function JourneyCardContent({ entry }: { entry: JourneyEntry }) {
  const meta = getKindMeta(entry.kind);
  const Icon = meta.Icon;

  return (
    <div className="flex flex-col justify-center h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${meta.pillClass}`}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{meta.label}</span>
          </span>
          {entry.badge && (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 border border-black/5 dark:border-white/10">
              {entry.badge}
            </span>
          )}
        </div>

        <span className="text-xs sm:text-sm font-mono font-medium text-slate-600 dark:text-slate-400">
          {entry.period}
        </span>
      </div>

      <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-snug">
        {entry.title}
      </h3>

      <p className="mt-1 text-sm font-semibold text-blue-700 dark:text-blue-400">
        {entry.organization}
        {entry.location ? ` · ${entry.location}` : ""}
      </p>

      <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
        {entry.summary}
      </p>

      {entry.details && entry.details.length > 0 && (
        <ul className="mt-3 space-y-1.5 text-sm text-slate-600 dark:text-slate-400">
          {entry.details.map((detail) => (
            <li key={detail} className="flex items-start gap-2">
              <span className="text-blue-500 mt-0.5" aria-hidden="true">
                •
              </span>
              <span>{detail}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Journey() {
  return (
    <section
      id="journey"
      className="relative z-10 py-8 sm:py-10 md:py-12 px-4 sm:px-6"
    >
      <div className="journey-sequence max-w-5xl mx-auto">
        <div className="journey-heading-track">
          <div className="journey-heading-sticky text-center">
            <h2 className="block pointer-events-auto text-[clamp(1.75rem,4vw,3rem)] font-bold tracking-tight heading-primary leading-[1.1]">
              Professional Journey
            </h2>
          </div>
        </div>

        {/* Native CSS sticky sibling stack (natural vertical flow below md & reduced motion) */}
        <div className="journey-stack max-w-3xl mx-auto">
          {journeyEntries.map((entry, index) => (
            <div
              key={`anchor-${entry.id}`}
              id={entry.parentId}
              data-nav-target="true"
              aria-hidden="true"
              className="pointer-events-none absolute left-0 right-0 h-px"
              style={{
                top: `calc(${index} * (var(--journey-card-min-h) + 24px) + 50vh - 6rem)`,
              }}
            >
              <div
                id={entry.id}
                data-nav-target="true"
                className="w-full h-full"
              />
            </div>
          ))}

          {journeyEntries.map((entry, index) => (
            <article
              key={entry.id}
              data-journey-entry={entry.id}
              data-journey-parent={entry.parentId}
              style={{ zIndex: index + 1 }}
              className="journey-card rounded-3xl p-5 sm:p-7 md:p-8 bg-white dark:bg-[#141417] border border-slate-200/90 dark:border-white/14 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.14)] dark:shadow-[0_20px_44px_-16px_rgba(0,0,0,0.82)]"
            >
              <JourneyCardContent entry={entry} />
            </article>
          ))}
        </div>
      </div>

      {/* Certifications Bento Grid */}
      <div
        id="certifications"
        data-nav-target="true"
        className="max-w-5xl mx-auto mt-5 sm:mt-7 rounded-3xl"
      >
        <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mb-4">
          Certifications &amp; Simulations
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4 md:gap-5">
          {certificationEntries.map((cert) => (
            <article
              key={cert.id}
              id={cert.id}
              data-nav-target="true"
              className="surface-secondary rounded-2xl p-5 flex flex-col justify-between floating-card"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <FiAward className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{cert.organization}</span>
                  </span>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">
                    {cert.period}
                  </span>
                </div>

                <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                  {cert.title}
                </h4>

                <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {cert.summary}
                </p>
              </div>

              {(cert.credentialId || cert.credentialUrl) && (
                <div className="mt-3 pt-2.5 border-t border-black/5 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-400">
                  {cert.credentialId && (
                    <span>Credential ID: {cert.credentialId}</span>
                  )}
                  {cert.credentialUrl && (
                    <a
                      href={cert.credentialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Verify ${cert.title} credential (opens in new tab)`}
                      className="inline-flex items-center gap-1 font-sans text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
                    >
                      <span>Verify Credential</span>
                      <FiExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
