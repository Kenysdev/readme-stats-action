/**
 * Regenerates two files from GitHub Linguist, the library GitHub itself uses
 * for language stats:
 *
 * - src/data/languages.json: every language GitHub counts, by name.
 * - src/data/extensions.json: file extension / file name -> language.
 *
 * Only "programming" and "markup" languages are kept, like GitHub's language
 * bar (no JSON, YAML, Markdown...). Languages are reported by their Linguist
 * group (TSX -> TypeScript), as GitHub's API does. When several languages claim
 * an extension, PREFERRED decides, then the one that lists it first. The
 * winner is picked among all languages, so ".md" goes to Markdown (and is then
 * left out) instead of to a rare programming language that also uses it.
 *
 * Usage: npm run linguist  (Node runs this file directly, stripping the types)
 */
import { writeFile } from "node:fs/promises";

const LINGUIST_VERSION = "v9.8.2";
const SOURCE = `https://raw.githubusercontent.com/github-linguist/linguist/${LINGUIST_VERSION}/lib/linguist/languages.yml`;

/** Winners for extensions several languages claim. */
const PREFERRED: Record<string, string> = {
  ".h": "C",
  ".ts": "TypeScript",
  ".m": "Objective-C",
  ".pl": "Perl",
  ".t": "Perl",
  ".v": "Verilog",
  ".fs": "F#",
  ".cs": "C#",
  ".r": "R",
  ".d": "D",
  ".inc": "PHP",
  ".pro": "Prolog",
  ".cls": "Apex",
  ".l": "Lex",
  ".ms": "Roff",
  ".n": "Roff",
  ".asm": "Assembly",
  ".s": "Assembly",
  ".sc": "Scala",
  ".mod": "Modula-2",
  ".nl": "NewLisp",
  ".gs": "JavaScript",
  ".es": "JavaScript",
  ".frm": "VBA",
  ".bas": "Visual Basic .NET",
  ".vba": "VBA",
  ".ice": "Slice",
  ".tpl": "Smarty",
  ".plt": "Gnuplot",
  ".sql": "SQL",
  ".hh": "C++",
  ".builds": "XML",
  ".ncl": "NCL",
  ".pp": "Puppet",
  ".rs": "Rust",
  ".x": "Logos",
  ".srt": "SubRip Text",
  ".cl": "Common Lisp",
  ".lisp": "Common Lisp",
  ".rpy": "Python",
  ".spec": "Python",
  ".j": "Jasmin",
  ".mask": "Unity3D Asset",
  ".fcgi": "PHP",
  ".cgi": "Perl",
  ".php": "PHP",
  ".sh": "Shell",
  ".md": "Markdown",
  ".ml": "OCaml",
  ".pm": "Perl",
  ".vim": "Vim script",
  ".nu": "Nushell",
  ".frag": "GLSL",
  ".as": "ActionScript",
  ".f": "Fortran",
  ".for": "Fortran",
  ".cake": "C#",
  ".ls": "LiveScript",
  ".st": "Smalltalk",
  ".odin": "Odin",
};

interface Language {
  name: string;
  type?: string;
  group?: string;
  extensions: string[];
  filenames: string[];
}

/** Just enough YAML for languages.yml: top-level keys, scalars and lists of scalars. */
function parse(yaml: string): Language[] {
  const languages: Language[] = [];
  let current: Language | undefined;
  let list: string[] | undefined;
  const unquote = (value: string) =>
    value
      .trim()
      .replace(/^"(.*)"$/, "$1")
      .replace(/^'(.*)'$/, "$1");

  for (const line of yaml.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("#") || line.startsWith("---")) continue;
    const top = /^(\S.*):\s*$/.exec(line);
    if (top?.[1]) {
      current = { name: unquote(top[1]), extensions: [], filenames: [] };
      languages.push(current);
      list = undefined;
      continue;
    }
    if (!current) continue;
    const item = /^ {2}- (.+)$/.exec(line);
    if (item?.[1] && list) {
      list.push(unquote(item[1]));
      continue;
    }
    const field = /^ {2}(\w+):\s*(.*)$/.exec(line);
    if (!field) continue;
    const [, key, value = ""] = field;
    list = key === "extensions" ? current.extensions : key === "filenames" ? current.filenames : undefined;
    if (key === "type") current.type = unquote(value);
    if (key === "group") current.group = unquote(value);
  }
  return languages;
}

const yaml = await (await fetch(SOURCE)).text();
const languages = parse(yaml);
const isCounted = (language: Language) => language.type === "programming" || language.type === "markup";
const reported = (language: Language) => language.group ?? language.name;
const countedNames = new Set(languages.filter(isCounted).map(reported));

const claims = new Map<string, { language: string; primary: boolean }[]>();
const claim = (key: string, language: string, primary: boolean) => {
  const entry = claims.get(key) ?? [];
  if (!entry.some((c) => c.language === language)) entry.push({ language, primary });
  claims.set(key, entry);
};
for (const language of languages) {
  for (const [i, ext] of language.extensions.entries()) claim(ext.toLowerCase(), reported(language), i === 0);
  for (const file of language.filenames) claim(file, reported(language), true);
}

const result: Record<string, string> = {};
const ambiguous: string[] = [];
for (const [key, candidates] of claims) {
  const preferred = PREFERRED[key];
  const primaries = candidates.filter((c) => c.primary);
  const winner =
    (preferred && candidates.some((c) => c.language === preferred) ? preferred : undefined) ??
    (primaries.length === 1 ? primaries[0]?.language : undefined) ??
    (candidates.length === 1 ? candidates[0]?.language : undefined);
  // A winner GitHub does not count (SQL is "data", Markdown is "prose") drops the key.
  if (winner) {
    if (countedNames.has(winner)) result[key] = winner;
  } else if (candidates.some((c) => countedNames.has(c.language))) {
    ambiguous.push(`${key}: ${candidates.map((c) => c.language).join(", ")}`);
  }
}

const names = [...countedNames].sort((a, b) => a.localeCompare(b));
await writeFile(new URL("../src/data/languages.json", import.meta.url), `${JSON.stringify(names, null, 1)}\n`);

const sorted = Object.fromEntries(Object.entries(result).sort(([a], [b]) => a.localeCompare(b)));
await writeFile(new URL("../src/data/extensions.json", import.meta.url), `${JSON.stringify(sorted, null, 1)}\n`);
console.log(
  `Linguist ${LINGUIST_VERSION}: ${names.length} languages, ${Object.keys(sorted).length} extensions and file names.`,
);
if (ambiguous.length) console.log(`\nLeft out, ambiguous (${ambiguous.length}):\n  ${ambiguous.join("\n  ")}`);
