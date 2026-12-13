/**
 * Safe access to the README the action rewrites: it must be a UTF-8 text file
 * inside the repository, so nothing outside it can be written and nothing
 * outside the markers can be altered.
 */
import { lstat, readFile, realpath } from "node:fs/promises";
import path from "node:path";

export interface ReadmeFile {
  /** Where to read and write it. */
  absolute: string;
  /** Path relative to the repository root, with forward slashes, as git names it. */
  relative: string;
}

const isInside = (root: string, target: string): boolean => {
  const relative = path.relative(root, target);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
};

/**
 * Where the README is. A path, a link or a linked folder that leads outside
 * the repository is refused, so the action cannot be pointed at any other file
 * on the runner.
 */
export async function resolveReadme(workspace: string, readmePath: string): Promise<ReadmeFile> {
  const absolute = path.resolve(workspace, readmePath);
  const outside = new Error(`readme_path must be inside the repository: ${readmePath}`);
  if (!isInside(workspace, absolute)) throw outside;

  const stats = await lstat(absolute).catch((cause: unknown) => {
    throw new Error(`Could not read the README at ${readmePath}`, { cause });
  });
  if (stats.isSymbolicLink()) throw new Error(`readme_path must be a file, not a link: ${readmePath}`);
  if (!stats.isFile()) throw new Error(`readme_path must be a file: ${readmePath}`);

  const [root, real] = await Promise.all([realpath(workspace), realpath(absolute)]);
  if (!isInside(root, real)) throw outside;
  return { absolute, relative: path.relative(workspace, absolute).split(path.sep).join("/") };
}

const UTF8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

/**
 * The file as text. Anything that is not valid UTF-8 is refused: decoding it
 * anyway would replace those bytes and change the README outside the markers.
 * A byte order mark is kept.
 */
export async function readText(file: string): Promise<string> {
  const bytes = await readFile(file);
  try {
    return UTF8.decode(bytes);
  } catch {
    throw new Error(`${path.basename(file)} is not UTF-8 text; it was left untouched. Save it as UTF-8.`);
  }
}
