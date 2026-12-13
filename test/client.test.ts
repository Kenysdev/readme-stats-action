import assert from "node:assert/strict";
import { test } from "node:test";
import { GitHubClient, GitHubError, rateLimitWait } from "../src/github/client.js";

type Reply = Response | Error;

/** A client whose fetch answers with `replies` in order, recording sleeps and warnings. */
function clientWith(replies: Reply[], options: { maxWaitMs?: number } = {}) {
  const calls = { fetch: 0, sleeps: [] as number[], warnings: [] as string[] };
  const client = new GitHubClient({
    token: "t",
    ...options,
    fetch: async () => {
      const reply = replies[calls.fetch++];
      if (!reply) throw new Error("no more replies");
      if (reply instanceof Error) throw reply;
      return reply;
    },
    sleep: async (ms) => void calls.sleeps.push(ms),
    onWarning: (message) => void calls.warnings.push(message),
  });
  return { client, calls };
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

test("transient failures are retried with backoff", async () => {
  const { client, calls } = clientWith([new TypeError("socket hang up"), json({}, 502), json({ data: { ok: 1 } })]);
  assert.deepEqual(await client.query("{ ok }"), { ok: 1 });
  assert.deepEqual(calls.sleeps, [1000, 2000]);
});

test("after the last retry, the failure is reported", async () => {
  const { client } = clientWith([json({}, 503), json({}, 503), json({}, 503), json({}, 503)]);
  await assert.rejects(client.query("{ ok }"), /503/);
});

test("partial results (e.g. SAML-protected organizations) are kept, with a warning", async () => {
  const { client, calls } = clientWith([
    json({
      data: { user: { pullRequests: { nodes: [null, { id: 2 }] } } },
      errors: [{ type: "FORBIDDEN", message: "Resource protected by organization SAML enforcement." }],
    }),
  ]);
  assert.deepEqual(await client.query("{ user }"), { user: { pullRequests: { nodes: [null, { id: 2 }] } } });
  assert.match(calls.warnings[0] ?? "", /SAML/);
});

test("real errors, a bad token and rate limits fail with a clear message", async () => {
  await assert.rejects(
    clientWith([json({ data: null, errors: [{ message: "Field 'x' doesn't exist" }] })]).client.query("{ x }"),
    (err: unknown) => err instanceof GitHubError && /Field 'x'/.test(err.message),
  );
  await assert.rejects(clientWith([json({}, 401)]).client.query("{ x }"), /rejected the token/);
  await assert.rejects(
    clientWith([
      json({ data: null, errors: [{ type: "RATE_LIMITED", message: "API rate limit exceeded" }] }),
    ]).client.query("{ x }"),
    /rate limit/,
  );
  const farReset = String(Math.ceil(Date.now() / 1000) + 3600);
  await assert.rejects(
    clientWith([json({}, 403, { "x-ratelimit-remaining": "0", "x-ratelimit-reset": farReset })]).client.query("{ x }"),
    /rate limit was reached \(403\)/,
  );
});

test("a short rate-limit wait is slept through", async () => {
  const { client, calls } = clientWith([json({}, 429, { "retry-after": "3" }), json({ data: { ok: 1 } })]);
  assert.deepEqual(await client.query("{ ok }"), { ok: 1 });
  assert.deepEqual(calls.sleeps, [3000]);
});

test("rate-limit headers are read as a wait in milliseconds", () => {
  assert.equal(rateLimitWait(new Headers({ "retry-after": "2" })), 2000);
  assert.equal(rateLimitWait(new Headers({ "x-ratelimit-remaining": "0", "x-ratelimit-reset": "100" }), 95_000), 5000);
  assert.equal(rateLimitWait(new Headers({ "x-ratelimit-remaining": "10" })), undefined);
});
