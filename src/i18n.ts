/** Card texts. Add a language by copying one block. */
import type { Category, StatKey } from "./types.js";

export interface Texts {
  title: string;
  stats: Record<StatKey, string>;
  repos: (n: number) => string;
  languages: string;
  categories: Record<Category, string>;
  more: (n: number) => string;
  footer: (link: string, date: string) => string;
}

export const STRINGS = {
  en: {
    title: "📊 GitHub Stats",
    stats: {
      commits: "📝 Commits",
      contributions: "🟩 Contributions",
      prs: "🔀 Pull requests",
      issues: "🐛 Issues",
      reviews: "👀 Reviews",
      contributed_to: "📦 Contributed to",
      stars: "⭐ Stars",
      repos: "📁 Repositories",
      followers: "👥 Followers",
    },
    repos: (n) => (n === 1 ? "repo" : "repos"),
    languages: "🧩 Languages",
    categories: {
      programming: "💻 Programming",
      frontend: "🎨 Frontend & markup",
      devops: "⚙️ Scripting & DevOps",
      data: "🗄️ Data & queries",
      docs: "📄 Docs",
    },
    more: (n) => `+ ${n} more`,
    footer: (link, date) => `🤖 Updated automatically by ${link} · data as of ${date}`,
  },
  es: {
    title: "📊 Estadísticas de GitHub",
    stats: {
      commits: "📝 Commits",
      contributions: "🟩 Contribuciones",
      prs: "🔀 Pull requests",
      issues: "🐛 Issues",
      reviews: "👀 Revisiones",
      contributed_to: "📦 Contribuí a",
      stars: "⭐ Estrellas",
      repos: "📁 Repositorios",
      followers: "👥 Seguidores",
    },
    repos: (n) => (n === 1 ? "repo" : "repos"),
    languages: "🧩 Lenguajes",
    categories: {
      programming: "💻 Programación",
      frontend: "🎨 Frontend y markup",
      devops: "⚙️ Scripting y DevOps",
      data: "🗄️ Datos y consultas",
      docs: "📄 Documentación",
    },
    more: (n) => `+ ${n} más`,
    footer: (link, date) => `🤖 Actualizado automáticamente por ${link} · datos del ${date}`,
  },
} satisfies Record<string, Texts>;

export type Locale = keyof typeof STRINGS;
export const LOCALES = Object.keys(STRINGS) as Locale[];

export const isLocale = (value: string): value is Locale => value in STRINGS;

export function strings(locale: string): Texts {
  if (!isLocale(locale)) throw new Error(`Unknown locale "${locale}" (available: ${LOCALES.join(", ")})`);
  return STRINGS[locale];
}
