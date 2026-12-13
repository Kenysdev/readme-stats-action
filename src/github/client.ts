/**
 * Transport for the GitHub GraphQL API: authentication, retries for transient
 * failures and rate limits, and partial results.
 *
 * GitHub answers some queries with data plus errors, for example when a token
 * is not authorized for an organization with SAML single sign-on. Those
 * "FORBIDDEN"/"NOT_FOUND" errors only blank out the affected nodes, so the
 * client keeps the data, reports a warning and lets the caller skip the nulls.
 */

export class GitHubError extends Error {
  override name = "GitHubError";
}

export interface ClientOptions {
  token: string;
  endpoint?: string;
  /** Retries after the first attempt, for network errors, 5xx and short rate-limit waits. */
  retries?: number;
  /** Longest rate-limit wait worth sleeping through, in milliseconds. */
  maxWaitMs?: number;
  onWarning?: (message: string) => void;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

interface GraphQLError {
  message: string;
  type?: string;
  path?: (string | number)[];
}

interface GraphQLResponse<T> {
  data?: T | null;
  errors?: GraphQLError[];
}

/** Error types that only blank out part of the answer. */
const PARTIAL_ERRORS = new Set(["FORBIDDEN", "NOT_FOUND"]);
const TRANSIENT_STATUS = new Set([500, 502, 503, 504]);

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class GitHubClient {
  readonly #token: string;
  readonly #endpoint: string;
  readonly #retries: number;
  readonly #maxWaitMs: number;
  readonly #onWarning: (message: string) => void;
  readonly #fetch: typeof fetch;
  readonly #sleep: (ms: number) => Promise<void>;

  constructor(options: ClientOptions) {
    this.#token = options.token;
    this.#endpoint = options.endpoint ?? process.env.GITHUB_GRAPHQL_URL ?? "https://api.github.com/graphql";
    this.#retries = options.retries ?? 3;
    this.#maxWaitMs = options.maxWaitMs ?? 60_000;
    this.#onWarning = options.onWarning ?? (() => {});
    this.#fetch = options.fetch ?? fetch;
    this.#sleep = options.sleep ?? defaultSleep;
  }

  async query<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const canRetry = attempt < this.#retries;
      let res: Response;
      try {
        res = await this.#fetch(this.#endpoint, {
          method: "POST",
          headers: {
            Authorization: `bearer ${this.#token}`,
            "Content-Type": "application/json",
            "User-Agent": "readme-stats-action",
          },
          body: JSON.stringify({ query, variables }),
        });
      } catch (cause) {
        if (canRetry) {
          await this.#sleep(backoff(attempt));
          continue;
        }
        throw new GitHubError(`Could not reach GitHub: ${describe(cause)}`, { cause });
      }

      if (res.status === 401) {
        throw new GitHubError("GitHub rejected the token (401). Check that the secret exists and has not expired.");
      }
      const wait = this.#retryDelay(res, attempt);
      if (wait !== undefined && canRetry) {
        await this.#sleep(wait);
        continue;
      }

      const body = (await res.json().catch(() => null)) as GraphQLResponse<T> | null;
      if (!res.ok || !body) throw new GitHubError(httpErrorMessage(res));
      return this.#unwrap(body);
    }
  }

  /** How long to wait before retrying this response, or undefined when it should not be retried. */
  #retryDelay(res: Response, attempt: number): number | undefined {
    if (TRANSIENT_STATUS.has(res.status)) return backoff(attempt);
    if (res.status !== 403 && res.status !== 429) return undefined;
    const wait = rateLimitWait(res.headers);
    return wait !== undefined && wait <= this.#maxWaitMs ? wait : undefined;
  }

  #unwrap<T>(body: GraphQLResponse<T>): T {
    const errors = body.errors ?? [];
    if (errors.some((e) => e.type === "RATE_LIMITED")) {
      throw new GitHubError("GitHub's API rate limit was reached. The next run will try again.");
    }
    const blocking = errors.filter((e) => !PARTIAL_ERRORS.has(e.type ?? ""));
    if (blocking.length || !body.data) {
      throw new GitHubError(
        `GitHub API error: ${(blocking.length ? blocking : errors).map((e) => e.message).join("; ")}`,
      );
    }
    if (errors.length) {
      this.#onWarning(`Some data was left out (${[...new Set(errors.map((e) => e.message))].join("; ")}).`);
    }
    return body.data;
  }
}

/** 1 s, 2 s, 4 s... */
const backoff = (attempt: number) => 1000 * 2 ** attempt;

/** Milliseconds until a rate limit lifts, from GitHub's headers. */
export function rateLimitWait(headers: Headers, now: number = Date.now()): number | undefined {
  const retryAfter = headers.get("retry-after");
  if (retryAfter && /^\d+$/.test(retryAfter)) return Number(retryAfter) * 1000;
  const reset = headers.get("x-ratelimit-reset");
  if (headers.get("x-ratelimit-remaining") === "0" && reset && /^\d+$/.test(reset)) {
    return Math.max(0, Number(reset) * 1000 - now);
  }
  return undefined;
}

function httpErrorMessage(res: Response): string {
  if (res.status === 403 || res.status === 429) {
    return `GitHub's API rate limit was reached (${res.status}). The next run will try again.`;
  }
  return `GitHub API answered ${res.status} ${res.statusText}`.trim();
}

const describe = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** For filtering the nulls GitHub leaves in connections it could not fully read. */
export const isPresent = <T>(value: T | null | undefined): value is T => value !== null && value !== undefined;
