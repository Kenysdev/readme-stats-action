/**
 * Builds the Markdown/HTML card. GitHub strips CSS from READMEs, so the "card"
 * is a one-cell table (GitHub draws its border, in both light and dark theme)
 * holding a second table that keeps stats, names, bars and numbers aligned.
 */
import { escapeHtml } from "./html.js";
import { strings, type Texts } from "./i18n.js";
import { iconOf } from "./languages.js";
import {
  BarScale,
  type LanguageGroup,
  type LanguageShare,
  type RenderOptions,
  type StatKey,
  type Stats,
  type Totals,
} from "./types.js";

export const ACTION_URL = "https://github.com/Kenysdev/readme-stats-action";
/** Marks the footer line, so a run can tell whether anything but the date changed. */
export const FOOTER_MARK = "<!-- readme-stats:updated -->";

export const DEFAULT_RENDER_OPTIONS: RenderOptions = {
  locale: "en",
  title: "",
  show: ["contributions", "commits", "prs", "contributed_to"],
  showLanguages: true,
  hideCategories: [],
  maxPerCategory: 8,
  minPercent: 0.5,
  barWidth: 20,
  barScale: BarScale.Largest,
  icons: true,
  iconSize: 16,
  align: "center",
  showFooter: true,
  timeZone: "UTC",
};

/**
 * Stats and languages share one HTML table on a 12-column grid, so both parts
 * have the same width and their edges line up. 12 splits evenly into rows of
 * 1, 2, 3 or 4 stats.
 */
const GRID = 12;
const STATS_PER_ROW = 4;
const SPAN = { name: 5, bar: 5, percent: 2 } as const;
const INDENT = "&nbsp;&nbsp;&nbsp;";

type Align = "left" | "center" | "right";

const cell = (tag: "td" | "th", span: number, content: string, align?: Align): string =>
  `<${tag} colspan="${span}"${align ? ` align="${align}"` : ""} nowrap>${content}</${tag}>`;
const row = (...cells: string[]): string => `<tr>${cells.join("")}</tr>`;

/** Formats numbers and percentages for one locale ("1,425" and "34.0%", or "1.425" and "34,0 %"). */
class Formatter {
  readonly #number: Intl.NumberFormat;
  readonly #percent: Intl.NumberFormat;

  constructor(locale: string) {
    this.#number = new Intl.NumberFormat(locale, { useGrouping: "always" });
    this.#percent = new Intl.NumberFormat(locale, {
      style: "percent",
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }

  number = (value: number): string => this.#number.format(value);

  /** `value` goes from 0 to 100. Shares that would round to 0.0 show as "<0.1%". */
  percent = (value: number): string =>
    value > 0 && value < 0.05 ? `<${this.#percent.format(0.001)}` : this.#percent.format(value / 100);
}

/**
 * The filled part of a language bar: `width` characters stand for `scale` (the
 * largest share, or 100), in half-character steps. Only "█" and "▌" are used:
 * every common monospace font has them, while the finer eighth blocks are
 * missing from Consolas (GitHub's code font on Windows). A non-zero share
 * always shows at least a half block.
 */
export function bar(percent: number, scale: number, width: number): string {
  if (width <= 0 || scale <= 0) return "";
  const halves = Math.min(width * 2, Math.max(percent > 0 ? 1 : 0, Math.round((percent / scale) * width * 2)));
  return "█".repeat(Math.floor(halves / 2)) + (halves % 2 === 1 ? "▌" : "");
}

/**
 * A language bar as HTML. Scaled to the largest language, it goes in <samp>,
 * which has the monospace font of <code> without its grey background: a track
 * would make the longest bar read as 100%. As a share of the total, the track
 * is the point, so it goes in <code>, padded to `width` with non-breaking
 * spaces that the grey background turns into the track.
 */
function barHtml(percent: number, maxPercent: number, options: RenderOptions): string {
  if (options.barWidth <= 0) return "";
  if (options.barScale === BarScale.Total) {
    const filled = bar(percent, 100, options.barWidth);
    return `<code>${filled}${"\u00a0".repeat(options.barWidth - filled.length)}</code>`;
  }
  return `<samp>${bar(percent, maxPercent, options.barWidth)}</samp>`;
}

function statRows(totals: Totals, show: StatKey[], texts: Texts, format: Formatter): string[] {
  const rows: string[] = [];
  for (let i = 0; i < show.length; i += STATS_PER_ROW) {
    const keys = show.slice(i, i + STATS_PER_ROW);
    const span = GRID / keys.length;
    const value = (key: StatKey) => {
      const bold = `<b>${format.number(totals[key])}</b>`;
      return key === "contributed_to" ? `${bold} ${texts.repos(totals[key])}` : bold;
    };
    rows.push(row(...keys.map((key) => cell("th", span, texts.stats[key], "center"))));
    rows.push(row(...keys.map((key) => cell("td", span, value(key), "center"))));
  }
  return rows;
}

function languageLabel(item: LanguageShare, options: RenderOptions): string {
  const name = escapeHtml(item.name);
  if (!options.icons) return name;
  const size = options.iconSize;
  return `<img src="${iconOf(item.name).url}" width="${size}" height="${size}" alt=""> ${name}`;
}

/** How many of a group's languages get their own row; the first one always does. */
const shownCount = (group: LanguageGroup, options: RenderOptions): number =>
  Math.min(
    options.maxPerCategory,
    Math.max(1, group.items.filter((item) => item.percent >= options.minPercent).length),
  );

function languageRows(groups: LanguageGroup[], texts: Texts, options: RenderOptions, format: Formatter): string[] {
  const maxPercent = Math.max(...groups.flatMap((group) => group.items.map((item) => item.percent)));
  const rows = [row(cell("th", GRID, texts.languages, "left"))];

  for (const group of groups) {
    const category = `<b>${texts.categories[group.category]}</b>`;
    rows.push(
      row(
        cell("td", SPAN.name + SPAN.bar, category),
        cell("td", SPAN.percent, `<b>${format.percent(group.percent)}</b>`, "right"),
      ),
    );

    const count = shownCount(group, options);
    for (const item of group.items.slice(0, count)) {
      const barCode = barHtml(item.percent, maxPercent, options);
      rows.push(
        row(
          cell("td", SPAN.name, `${INDENT}${languageLabel(item, options)}`),
          cell("td", SPAN.bar, barCode),
          cell("td", SPAN.percent, format.percent(item.percent), "right"),
        ),
      );
    }

    // Languages past the limit, or too small to matter, fold into one row.
    const rest = group.items.slice(count);
    if (rest.length) {
      const list = rest.map((item) => `${languageLabel(item, options)} ${format.percent(item.percent)}`).join("<br>");
      rows.push(row(cell("td", GRID, `<details><summary>${texts.more(rest.length)}</summary>${list}</details>`)));
    }
  }
  return rows;
}

/** The card without its footer. */
export function renderCard(stats: Stats, options: Partial<RenderOptions> = {}): string {
  const settings = { ...DEFAULT_RENDER_OPTIONS, ...options };
  const texts = strings(settings.locale);
  const format = new Formatter(settings.locale);

  const rows: string[] = [];
  if (settings.show.length) rows.push(...statRows(stats.totals, settings.show, texts, format));
  const groups = stats.languages.filter((group) => !settings.hideCategories.includes(group.category));
  if (settings.showLanguages && groups.length) rows.push(...languageRows(groups, texts, settings, format));

  const parts = [`### ${escapeHtml(settings.title || texts.title)}`];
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
