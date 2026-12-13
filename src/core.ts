/**
 * The few pieces of @actions/core this action needs, written by hand so the
 * action has no runtime dependencies.
 */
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

export function getIntegerInput(name: string, fallback: number, { min = 0, max = Infinity } = {}): number {
  const value = getInput(name);
  if (!value) return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new Error(`Input "${name}" must be a whole number between ${min} and ${max}, got "${value}"`);
  }
  return number;
}

export function getNumberInput(name: string, fallback: number, { min = -Infinity, max = Infinity } = {}): number {
  const value = getInput(name);
  if (!value) return fallback;
  const number = Number(value.replace(",", "."));
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new Error(`Input "${name}" must be a number between ${min} and ${max}, got "${value}"`);
  }
  return number;
}

/** Splits "a, b,c" into ["a", "b", "c"]. */
export function getListInput(name: string, fallback: string[] = []): string[] {
  const value = getInput(name);
  if (!value) return fallback;
  return value
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function setOutput(name: string, value: string): void {
  const file = process.env.GITHUB_OUTPUT;
  if (file) appendFileSync(file, `${name}=${value}${EOL}`);
}

export function setSecret(value: string): void {
  if (value && process.env.GITHUB_ACTIONS) process.stdout.write(`::add-mask::${value}${EOL}`);
}

export const info = (message: string): void => void process.stdout.write(`${message}${EOL}`);
export const warning = (message: string): void => void process.stdout.write(`::warning::${message}${EOL}`);
export const error = (message: string): void => void process.stdout.write(`::error::${message}${EOL}`);

export async function group<T>(title: string, fn: () => T | Promise<T>): Promise<T> {
  const inActions = Boolean(process.env.GITHUB_ACTIONS);
  info(inActions ? `::group::${title}` : `\n— ${title}`);
  try {
    return await fn();
  } finally {
    if (inActions) info("::endgroup::");
  }
}
