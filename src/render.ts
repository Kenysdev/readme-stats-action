/**
 * Builds the Markdown/HTML card. GitHub strips CSS from READMEs, so the "card"
 * is a one-cell table (GitHub draws its border, in both light and dark theme)
 * holding a second table that keeps stats, names, bars and numbers aligned.
 */
import { iconOf } from "./languages.js";
import { strings, type Texts } from "./i18n.js";
import type { LanguageGroup, LanguageShare, RenderOptions, StatKey, Stats, Totals } from "./types.js";

export const ACTION_URL = "https://github.com/Kenysdev/readme-stats-action";
/** Marks the footer line, so a run can tell whether anything but the date changed. */
export const FOOTER_MARK = "<!-- readme-stats:updated -->";

const STATS_PER_ROW = 4;
const INDENT = "&nbsp;&nbsp;&nbsp;";

export const DEFAULT_RENDER_OPTIONS: RenderOptions = {
  locale: "en",
  title: "",
  show: ["contributions", "commits", "prs", "contributed_to"],
  showLanguages: true,
  hideCategories: [],
  maxPerCategory: 8,
  minPercent: 0.5,
  barWidth: 12,
  icons: true,
  iconSize: 16,
  align: "center",
  showFooter: true,
  timeZone: "UTC",
};

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "|": "&#124;" };
const escape = (text: string): string => text.replace(/[&<>"|]/g, (c) => ENTITIES[c] ?? c);

function iconHtml(language: string, size: number): string {
  const icon = iconOf(language);
  return icon ? `<img src="${icon.url}" width="${size}" height="${size}" alt=""> ` : "";
}

export function bar(percent: number, maxPercent: number, width: number): string {
  if (width <= 0) return "";
  const filled = maxPercent > 0 ? Math.max(percent > 0 ? 1 : 0, Math.round((percent / maxPercent) * width)) : 0;
  // The empty part is non-breaking spaces: the code span's own background
  // draws the track, which looks cleaner than a shaded character.
  return "█".repeat(filled) + " ".repeat(width - filled);
}

function formatPercent(value: number, locale: string): string {
  if (value > 0 && value < 0.1) return "<0.1 %";
  return `${new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value)} %`;
}

/**
 * Stats and languages share one HTML table on a 12-column grid, so both parts
 * have the same width and their edges line up. 12 splits evenly into 1, 2, 3
 * or 4 stats per row.
 */
const GRID = 12;
const SPAN = { name: 5, bar: 5, percent: 2 } as const;

const cell = (tag: "td" | "th", span: number, content: string, align?: "left" | "center" | "right") =>
  `<${tag} colspan="${span}"${align ? ` align="${align}"` : ""} nowrap>${content}</${tag}>`;

function statsRows(totals: Totals, show: StatKey[], texts: Texts, locale: string): string[] {
  const number = new Intl.NumberFormat(locale, { useGrouping: "always" });
  const rows: string[] = [];
  for (let i = 0; i < show.length; i += STATS_PER_ROW) {
    const keys = show.slice(i, i + STATS_PER_ROW);
    const span = GRID / keys.length;
    const values = keys.map((key) => {
      const value = `<b>${number.format(totals[key])}</b>`;
      return key === "contributed_to" ? `${value} ${texts.repos(totals[key])}` : value;
    });
    rows.push(`<tr>${keys.map((key) => cell("th", span, texts.stats[key], "center")).join("")}</tr>`);
    rows.push(`<tr>${values.map((value) => cell("td", span, value, "center")).join("")}</tr>`);
  }
  return rows;
}

function languageLabel(item: LanguageShare, options: RenderOptions): string {
  return `${options.icons ? iconHtml(item.name, options.iconSize) : ""}${escape(item.name)}`;
}

/** Languages past the limit, or too small to matter, fold into a "+ N more" row. */
function languageRows(groups: LanguageGroup[], texts: Texts, options: RenderOptions): string[] {
  const maxPercent = Math.max(...groups.flatMap((group) => group.items.map((item) => item.percent)));
  const percent = (value: number) => formatPercent(value, options.locale);
  const rows = [`<tr>${cell("th", GRID, texts.languages, "left")}</tr>`];

  for (const group of groups) {
    rows.push(
      `<tr>${cell("td", SPAN.name + SPAN.bar, `<b>${texts.categories[group.category]}</b>`)}${cell("td", SPAN.percent, `<b>${percent(group.percent)}</b>`, "right")}</tr>`,
    );
    // The first language always shows, so no category is only a "+ N more" row.
    const shownCount = Math.min(
      options.maxPerCategory,
      Math.max(1, group.items.filter((item) => item.percent >= options.minPercent).length),
    );
    for (const item of group.items.slice(0, shownCount)) {
      const barCell = options.barWidth > 0 ? `<code>${bar(item.percent, maxPercent, options.barWidth)}</code>` : "";
      rows.push(
        `<tr>${cell("td", SPAN.name, `${INDENT}${languageLabel(item, options)}`)}${cell("td", SPAN.bar, barCell)}${cell("td", SPAN.percent, percent(item.percent), "right")}</tr>`,
      );
    }
    const rest = group.items.slice(shownCount);
    if (rest.length) {
      const list = rest.map((item) => `${languageLabel(item, options)} ${percent(item.percent)}`).join("<br>");
      rows.push(`<tr>${cell("td", GRID, `<details><summary>${texts.more(rest.length)}</summary>${list}</details>`)}</tr>`);
    }
  }
  return rows;
}

/** The card without its footer. */
export function renderCard(stats: Stats, options: Partial<RenderOptions> = {}): string {
  const settings = { ...DEFAULT_RENDER_OPTIONS, ...options };
  const texts = strings(settings.locale);

  const rows: string[] = [];
  if (settings.show.length) rows.push(...statsRows(stats.totals, settings.show, texts, settings.locale));
  const groups = stats.languages.filter((group) => !settings.hideCategories.includes(group.category));
  if (settings.showLanguages && groups.length) rows.push(...languageRows(groups, texts, settings));

  const parts = [`### ${escape(settings.title || texts.title)}`];
  // No blank line inside: Markdown would end the HTML block there.
  if (rows.length) parts.push(["<table>", ...rows, "</table>"].join("\n"));

  const tableAlign = settings.align === "center" ? ' align="center"' : "";
  return [`<table${tableAlign}><tr><td>`, "", parts.join("\n\n"), ""].join("\n");
}

export function renderFooter(date: Date, { locale = "en", timeZone = "UTC" }: Partial<RenderOptions> = {}): string {
  const texts = strings(locale);
  const formatted = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone }).format(date);
  const link = `<a href="${ACTION_URL}">readme-stats-action</a>`;
  return [`<sub>${texts.footer(link, formatted)}</sub> ${FOOTER_MARK}`, "", "</td></tr></table>"].join("\n");
}

/** Full card: body plus footer. */
export function render(stats: Stats, options: Partial<RenderOptions> = {}, date: Date = new Date()): string {
  const body = renderCard(stats, options);
  return options.showFooter === false ? `${body}\n</td></tr></table>` : `${body}\n${renderFooter(date, options)}`;
}
