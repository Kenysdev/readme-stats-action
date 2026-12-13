/**
 * Builds an HTML page that shows a README the way GitHub shows it on a
 * profile: rendered by GitHub's own Markdown API (same sanitizer, same image
 * proxy) and styled with GitHub's Markdown CSS, with a light/dark switch.
 */
import { GitHubError } from "./github.js";

const CSS = "https://cdn.jsdelivr.net/npm/github-markdown-css@5";

/** Renders Markdown with GitHub's API, in the context of a repository (for relative links). */
export async function renderMarkdown(token: string, text: string, context: string): Promise<string> {
  const res = await fetch("https://api.github.com/markdown", {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `bearer ${token}` } : {}),
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "readme-stats-action",
    },
    body: JSON.stringify({ text, mode: "gfm", context }),
  });
  if (!res.ok) throw new GitHubError(`GitHub could not render the Markdown: ${res.status} ${res.statusText}`);
  return res.text();
}

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** A standalone page that frames the rendered README like a GitHub profile. */
export function previewPage(html: string, { title }: { title: string }): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)} · preview</title>
<link id="theme" rel="stylesheet" href="${CSS}/github-markdown-light.css">
<style>
  :root { color-scheme: light; --bg: #ffffff; --border: #d1d9e0; --muted: #59636e; --head: #f6f8fa; }
  :root[data-theme="dark"] { color-scheme: dark; --bg: #0d1117; --border: #3d444d; --muted: #9198a1; --head: #151b23; }
  body { margin: 0; background: var(--bg); font: 14px -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif; color: var(--muted); }
  .bar { display: flex; justify-content: space-between; align-items: center; max-width: 896px; margin: 24px auto 12px; padding: 0 16px; }
  .bar button { font: inherit; color: inherit; background: var(--head); border: 1px solid var(--border); border-radius: 6px; padding: 4px 12px; cursor: pointer; }
  .bar button[aria-pressed="true"] { font-weight: 600; }
  .box { max-width: 896px; margin: 0 auto 48px; border: 1px solid var(--border); border-radius: 6px; }
  .box header { padding: 8px 16px; border-bottom: 1px solid var(--border); background: var(--head); border-radius: 6px 6px 0 0; font-size: 12px; }
  .markdown-body { padding: 24px; background: transparent; }
  @media (max-width: 767px) { .markdown-body { padding: 16px; } .bar, .box { margin-left: 8px; margin-right: 8px; } }
</style>
</head>
<body>
<div class="bar">
  <span>Preview, rendered by GitHub's Markdown API</span>
  <span><button data-theme="light" aria-pressed="true">Light</button> <button data-theme="dark" aria-pressed="false">Dark</button></span>
</div>
<div class="box">
  <header>${escape(title)}</header>
  <article class="markdown-body">
${html}
  </article>
</div>
<script>
  const set = (theme) => {
    document.documentElement.dataset.theme = theme;
    document.getElementById("theme").href = "${CSS}/github-markdown-" + theme + ".css";
    for (const b of document.querySelectorAll("button[data-theme]")) b.setAttribute("aria-pressed", String(b.dataset.theme === theme));
  };
  for (const b of document.querySelectorAll("button[data-theme]")) b.addEventListener("click", () => set(b.dataset.theme));
  set(matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
</script>
</body>
</html>
`;
}
