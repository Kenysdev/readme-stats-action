/**
 * Puts the card between the markers in the README and tells whether anything
 * other than the "last updated" date would change.
 */
import { FOOTER_MARK } from "./render.js";

export const START = "<!-- README-STATS:START -->";
export const END = "<!-- README-STATS:END -->";

export class MarkerError extends Error {}

function locate(readme: string): { start: number; end: number } {
  const start = readme.indexOf(START);
  const end = readme.indexOf(END);
  if (start === -1 || end === -1) {
    throw new MarkerError(`The README needs both markers where the card goes:\n${START}\n${END}`);
  }
  if (end < start) throw new MarkerError(`${END} comes before ${START} in the README.`);
  if (readme.indexOf(START, start + 1) !== -1) throw new MarkerError(`${START} appears more than once.`);
  return { start, end };
}

/** Current content between the markers. */
export function currentBlock(readme: string): string {
  const { start, end } = locate(readme);
  return readme.slice(start + START.length, end).trim();
}

/** The block without its footer line, so a new date alone is not a change. */
export const withoutDate = (block: string): string =>
  block
    .split(/\r?\n/)
    .filter((line) => !line.includes(FOOTER_MARK))
    .join("\n")
    .trim();

/**
 * The new README, and whether the stats themselves changed (a different date
 * alone does not count).
 */
export function updateReadme(readme: string, block: string): { readme: string; changed: boolean } {
  const { start, end } = locate(readme);
  const eol = readme.includes("\r\n") ? "\r\n" : "\n";
  const changed = withoutDate(currentBlock(readme)) !== withoutDate(block);
  if (!changed) return { readme, changed };
  const content = block.replace(/\r?\n/g, eol);
  const updated = `${readme.slice(0, start + START.length)}${eol}${content}${eol}${readme.slice(end)}`;
  return { readme: updated, changed };
}
