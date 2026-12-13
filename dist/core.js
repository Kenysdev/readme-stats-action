/**
 * The few pieces of @actions/core this action needs, written by hand so the
 * action has no runtime dependencies.
 */
import { randomUUID } from "node:crypto";
import { appendFileSync } from "node:fs";
import { EOL } from "node:os";
/** Reads an action input the way the runner passes it (INPUT_<NAME>). */
export function getInput(name, { required = false, fallback = "" } = {}) {
    const key = `INPUT_${name.replace(/ /g, "_").toUpperCase()}`;
    const value = (process.env[key] ?? "").trim();
    if (!value && required)
        throw new Error(`Input required and not supplied: ${name}`);
    return value || fallback;
}
export function getBooleanInput(name, fallback) {
    const value = getInput(name).toLowerCase();
    if (!value)
        return fallback;
    if (["true", "yes", "1", "on"].includes(value))
        return true;
    if (["false", "no", "0", "off"].includes(value))
        return false;
    throw new Error(`Input "${name}" must be true or false, got "${value}"`);
}
export function getNumberInput(name, fallback, { min = -Infinity, max = Infinity } = {}) {
    const value = getInput(name);
    if (!value)
        return fallback;
    const number = Number(value.replace(",", "."));
    if (!Number.isFinite(number) || number < min || number > max) {
        throw new Error(`Input "${name}" must be a number between ${min} and ${max}, got "${value}"`);
    }
    return number;
}
export function getIntegerInput(name, fallback, range = {}) {
    const number = getNumberInput(name, fallback, range);
    if (!Number.isInteger(number))
        throw new Error(`Input "${name}" must be a whole number, got "${getInput(name)}"`);
    return number;
}
/** Splits "a, b,c" (or one item per line) into ["a", "b", "c"]. */
export function getListInput(name, fallback = []) {
    const value = getInput(name);
    if (!value)
        return fallback;
    return value
        .split(/[,\n]/)
        .map((item) => item.trim())
        .filter(Boolean);
}
/** Writes a step output, with a delimiter so any value is safe. */
export function setOutput(name, value) {
    const file = process.env.GITHUB_OUTPUT;
    if (!file)
        return;
    const delimiter = `ghadelimiter_${randomUUID()}`;
    appendFileSync(file, `${name}<<${delimiter}${EOL}${value}${EOL}${delimiter}${EOL}`);
}
/**
 * Workflow commands end at the first line break, so messages are escaped the
 * way the runner expects (%, CR and LF).
 */
export const escapeData = (text) => text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
const inActions = () => Boolean(process.env.GITHUB_ACTIONS);
const command = (name, message) => process.stdout.write(`::${name}::${escapeData(message)}${EOL}`);
export function setSecret(value) {
    if (value && inActions())
        command("add-mask", value);
}
export const info = (message) => void process.stdout.write(`${message}${EOL}`);
export function warning(message) {
    if (inActions())
        command("warning", message);
    else
        process.stderr.write(`Warning: ${message}${EOL}`);
}
export function error(message) {
    if (inActions())
        command("error", message);
    else
        process.stderr.write(`Error: ${message}${EOL}`);
}
/** Runs `fn` inside a collapsible log group. */
export async function group(title, fn) {
    if (inActions())
        command("group", title);
    else
        info(`\n— ${title}`);
    try {
        return await fn();
    }
    finally {
        if (inActions())
            info("::endgroup::");
    }
}
