/**
 * Command-line flags of the local tools: "--name value" or "--name=value".
 * A bare "--" (which package managers may pass through) is skipped.
 */
export function parseArgs(args, localFlags) {
    const parsed = { local: {}, inputs: {} };
    for (let i = 0; i < args.length; i++) {
        const flag = args[i] ?? "";
        if (flag === "--")
            continue;
        if (!flag.startsWith("--"))
            throw new Error(`Unexpected argument "${flag}"`);
        const equals = flag.indexOf("=");
        const name = flag.slice(2, equals === -1 ? undefined : equals);
        const value = equals === -1 ? args[++i] : flag.slice(equals + 1);
        if (!name)
            throw new Error(`Unexpected argument "${flag}"`);
        if (value === undefined)
            throw new Error(`Missing value for --${name}`);
        if (localFlags.includes(name))
            parsed.local[name] = value;
        else
            parsed.inputs[name.replace(/-/g, "_")] = value;
    }
    return parsed;
}
/** Hands flags to readConfig() the way the runner hands action inputs. */
export function applyInputs(inputs) {
    for (const [name, value] of Object.entries(inputs))
        process.env[`INPUT_${name.toUpperCase()}`] = value;
    process.env.INPUT_TOKEN ||= process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
}
