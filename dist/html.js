/** Small HTML helpers shared by the card and the preview page. */
const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "|": "&#124;" };
/**
 * Escapes text for HTML and for Markdown tables. "|" is escaped too: inside a
 * Markdown table it would start a new cell.
 */
export const escapeHtml = (text) => text.replace(/[&<>"|]/g, (c) => ENTITIES[c] ?? c);
