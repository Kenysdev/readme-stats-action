/**
 * The few pieces of @actions/core this action needs, written by hand so the
 * action has no runtime dependencies.
 */
import { randomUUID } from "node:crypto";
import { appendFileSync } from "node:fs";
import { EOL } from "node:os";

interface InputOptions {
  required?: boolean;
  fallback?: string;
}

/** Reads an action input the way the runner passes it (INPUT_<NAME>). */
export function getInput(name: string, { required = false, fallback = "" }: InputOptions = {}): string {
  const key = `INPUT_${name.replace(/ /g, "_").toUpperCase()}`;
  const value = (process.env[key] ?? "").trim();
  if (!value && required) throw new Error(`Input required and not supplied: ${name}`);
  return value || fallback;
}

export function getBooleanInput(name: string, fallback: boolean): boolean {
  const value = getInput(name).toLowerCase();
  if (!value) return fallback;
  if (["true", "yes", "1", "on"].includes(value)) return true;
  if (["false", "no", "0", "off"].includes(value)) return false;
  throw new Error(`Input "${name}" must be true or false, got "${value}"`);
}

interface Range {
  min?: number;
  max?: number;
}

export function getNumberInput(
  name: string,
  fallback: number,
  { min = -Infinity, max = Infinity }: Range = {},
): number {
  const value = getInput(name);
  if (!value) return fallback;
  const number = Number(value.replace(",", "."));
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new Error(`Input "${name}" must be a number between ${min} and ${max}, got "${value}"`);
  }
  return number;
}

export function getIntegerInput(name: string, fallback: number, range: Range = {}): number {
  const number = getNumberInput(name, fallback, range);
  if (!Number.isInteger(number)) throw new Error(`Input "${name}" must be a whole number, got "${getInput(name)}"`);
  return number;
}

/** Splits "a, b,c" (or one item per line) into ["a", "b", "c"]. */
export function getListInput(name: string, fallback: string[] = []): string[] {
  const value = getInput(name);
  if (!value) return fallback;
  return value
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

/** Writes a step output, with a delimiter so any value is safe. */
export function setOutput(name: string, value: string): void {
  const file = process.env.GITHUB_OUTPUT;
  if (!file) return;
  const delimiter = `ghadelimiter_${randomUUID()}`;
  appendFileSync(file, `${name}<<${delimiter}${EOL}${value}${EOL}${delimiter}${EOL}`);
}

/**
 * Workflow commands end at the first line break, so messages are escaped the
 * way the runner expects (%, CR and LF).
 */
export const escapeData = (text: string): string =>
  text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");

const inActions = () => Boolean(process.env.GITHUB_ACTIONS);
const command = (name: string, message: string) => process.stdout.write(`::${name}::${escapeData(message)}${EOL}`);

export function setSecret(value: string): void {
  if (value && inActions()) command("add-mask", value);
}

export const info = (message: string): void => void process.stdout.write(`${message}${EOL}`);

export function warning(message: string): void {
  if (inActions()) command("warning", message);
  else process.stderr.write(`Warning: ${message}${EOL}`);
}

export function error(message: string): void {
  if (inActions()) command("error", message);
  else process.stderr.write(`Error: ${message}${EOL}`);
}

/** Runs `fn` inside a collapsible log group. */
export async function group<T>(title: string, fn: () => T | Promise<T>): Promise<T> {
  if (inActions()) command("group", title);
  else info(`\n— ${title}`);
  try {
    return await fn();
  } finally {
    if (inActions()) info("::endgroup::");
  }
}
