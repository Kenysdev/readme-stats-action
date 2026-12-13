/** Runs `fn` with the given environment variables (undefined deletes one), then restores them. */
export function withEnv<T>(vars: Record<string, string | undefined>, fn: () => T): T {
  const saved = Object.fromEntries(Object.keys(vars).map((key) => [key, process.env[key]]));
  const assign = (values: Record<string, string | undefined>) => {
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
  assign(vars);
  try {
    return fn();
  } finally {
    assign(saved);
  }
}

/** Every INPUT_* variable currently set, mapped to undefined: start a test from no inputs at all. */
export const noInputs = (): Record<string, undefined> =>
  Object.fromEntries(
    Object.keys(process.env)
      .filter((key) => key.startsWith("INPUT_"))
      .map((key) => [key, undefined]),
  );
