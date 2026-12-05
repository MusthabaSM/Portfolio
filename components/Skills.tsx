import type { ReactNode } from "react";
import {
  FaJava,
  FaPython,
  FaJs,
  FaReact,
  FaNodeJs,
  FaGitAlt,
  FaHtml5,
  FaCss3Alt,
  FaDatabase,
  FaBrain,
} from "react-icons/fa";
import {
  SiTypescript,
  SiNextdotjs,
  SiTailwindcss,
  SiPostgresql,
  SiSolidity,
  SiEthereum,
  SiScikitlearn,
  SiFastapi,
  SiSpringboot,
  SiMysql,
  SiRedis,
  SiMongodb,
  SiDocker,
} from "react-icons/si";
import { FiCode, FiCpu, FiLayers } from "react-icons/fi";
import { skillCategories, SkillIconKey } from "@/data/skills";

function renderSkillIcon(iconKey: SkillIconKey): ReactNode {
  const cls = "w-4 h-4 shrink-0";
  switch (iconKey) {
    case "java":
      return <FaJava className={`${cls} text-orange-600 dark:text-orange-400`} aria-hidden="true" />;
    case "python":
      return <FaPython className={`${cls} text-sky-600 dark:text-sky-400`} aria-hidden="true" />;
    case "javascript":
      return <FaJs className={`${cls} text-amber-500 dark:text-amber-400`} aria-hidden="true" />;
    case "typescript":
      return <SiTypescript className={`${cls} text-blue-600 dark:text-blue-400`} aria-hidden="true" />;
    case "sql":
      return <FaDatabase className={`${cls} text-slate-700 dark:text-slate-300`} aria-hidden="true" />;
    case "solidity":
      return <SiSolidity className={`${cls} text-slate-700 dark:text-slate-300`} aria-hidden="true" />;
    case "react":
      return <FaReact className={`${cls} text-cyan-500 dark:text-cyan-400`} aria-hidden="true" />;
    case "nextjs":
      return <SiNextdotjs className={`${cls} text-slate-900 dark:text-white`} aria-hidden="true" />;
    case "html":
      return <FaHtml5 className={`${cls} text-orange-600 dark:text-orange-400`} aria-hidden="true" />;
    case "css":
      return <FaCss3Alt className={`${cls} text-blue-600 dark:text-blue-400`} aria-hidden="true" />;
    case "tailwind":
      return <SiTailwindcss className={`${cls} text-sky-500 dark:text-sky-400`} aria-hidden="true" />;
    case "nodejs":
      return <FaNodeJs className={`${cls} text-emerald-600 dark:text-emerald-400`} aria-hidden="true" />;
    case "rest":
      return <FiCode className={`${cls} text-slate-700 dark:text-slate-300`} aria-hidden="true" />;
    case "fastapi":
      return <SiFastapi className={`${cls} text-teal-600 dark:text-teal-400`} aria-hidden="true" />;
    case "springboot":
      return <SiSpringboot className={`${cls} text-green-600 dark:text-green-400`} aria-hidden="true" />;
    case "postgresql":
      return <SiPostgresql className={`${cls} text-blue-700 dark:text-blue-400`} aria-hidden="true" />;
    case "mysql":
      return <SiMysql className={`${cls} text-sky-700 dark:text-sky-400`} aria-hidden="true" />;
    case "redis":
      return <SiRedis className={`${cls} text-red-600 dark:text-red-400`} aria-hidden="true" />;
    case "mongodb":
      return <SiMongodb className={`${cls} text-green-600 dark:text-green-400`} aria-hidden="true" />;
    case "ml":
      return <FaBrain className={`${cls} text-slate-700 dark:text-slate-300`} aria-hidden="true" />;
    case "xai":
      return <FiCpu className={`${cls} text-slate-700 dark:text-slate-300`} aria-hidden="true" />;
    case "scikitlearn":
      return <SiScikitlearn className={`${cls} text-amber-600 dark:text-amber-400`} aria-hidden="true" />;
    case "blockchain":
      return <SiEthereum className={`${cls} text-slate-700 dark:text-slate-300`} aria-hidden="true" />;
    case "git":
      return <FaGitAlt className={`${cls} text-orange-600 dark:text-orange-400`} aria-hidden="true" />;
    case "docker":
      return <SiDocker className={`${cls} text-blue-600 dark:text-blue-400`} aria-hidden="true" />;
    default:
      return <FiLayers className={`${cls} text-slate-600 dark:text-slate-300`} aria-hidden="true" />;
  }
}

export default function Skills() {
  return (
    <section id="skills" className="section-pad-y px-4 sm:px-6 relative z-10">
      <div className="max-w-7xl mx-auto">
        <div className="text-center section-heading-gap">
          <h2 className="text-[clamp(2rem,4.5vw,3.25rem)] font-bold tracking-tight heading-primary leading-[1.12]">
            Core Technologies
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
          {skillCategories.map((category) => (
            <div
              key={category.id}
              id={category.id}
              data-nav-target="true"
              className="glass-card rounded-3xl p-5 sm:p-6 floating-card flex flex-col"
            >
              <div className="mb-3">
                <h3 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {category.title}
                </h3>
              </div>

              <ul className="flex flex-wrap gap-2 mt-auto pt-2" aria-label={category.title}>
                {category.skills.map((skill) => (
                  <li
                    key={skill.id}
                    id={skill.id}
                    data-nav-target="true"
                    className="inline-flex items-center gap-2 px-3 py-1.5 text-xs sm:text-[13px] font-medium rounded-full bg-slate-100/90 dark:bg-white/[0.06] border border-black/5 dark:border-white/10 text-slate-800 dark:text-slate-200 transition-colors hover:bg-slate-200/80 dark:hover:bg-white/10"
                  >
                    {renderSkillIcon(skill.iconKey)}
                    <span>{skill.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
