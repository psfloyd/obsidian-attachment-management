import { App, ReferenceCache, getLinkpath } from "obsidian";

// Characters that are illegal in file names (any OS) or break Obsidian links.
const ILLEGAL_NAME_CHARS = /[\\/:*?"<>|#^[\]]/g;
// Image embed size hints such as `|300` or `|300x200`, which are not link text.
const SIZE_HINT_RE = /^\d+(x\d+)?$/;

/**
 * Extracts the user-written link text from the raw link source.
 * - `[text](path)` / `![text](path)` → `text`
 * - `[[path|text]]` / `![[path|text]]` → `text`
 * - `[[path]]`, `![](path)`, size hints (`|300`) → "" (no link text)
 */
export function extractLinkText(original: string): string {
  let text = "";
  const wiki = original.match(/^!?\[\[[^|\]]*\|(.*)\]\]$/);
  if (wiki) {
    text = wiki[1];
  } else {
    const md = original.match(/^!?\[(.*)\]\(.*\)$/);
    if (md) {
      text = md[1];
      // markdown image embeds may carry a size hint: ![alt|300](img.png)
      const pipe = text.lastIndexOf("|");
      if (pipe !== -1 && SIZE_HINT_RE.test(text.slice(pipe + 1).trim())) {
        text = text.slice(0, pipe);
      }
    }
  }
  text = text.trim();
  if (SIZE_HINT_RE.test(text)) {
    return "";
  }
  return sanitizeLinkText(text);
}

/** Makes link text safe to use as (part of) a file name. */
export function sanitizeLinkText(text: string): string {
  return text.replace(ILLEGAL_NAME_CHARS, "-").replace(/\s+/g, " ").trim().replace(/\.+$/, "");
}

/**
 * Returns the link text of the first link in `notePath` that points to `attachPath`,
 * or "" when there is none (no such link, or the link has no text).
 */
export function getLinkTextForAttachment(app: App, notePath: string, attachPath: string): string {
  const cache = app.metadataCache.getCache(notePath);
  if (!cache) {
    return "";
  }
  const refs: ReferenceCache[] = [...(cache.links ?? []), ...(cache.embeds ?? [])];
  refs.sort((a, b) => a.position.start.offset - b.position.start.offset);

  for (const ref of refs) {
    let linkpath = ref.link;
    try {
      linkpath = decodeURI(linkpath);
    } catch {
      // keep the raw link
    }
    const dest = app.metadataCache.getFirstLinkpathDest(getLinkpath(linkpath), notePath);
    if (dest?.path !== attachPath) {
      continue;
    }
    const text = extractLinkText(ref.original);
    if (text !== "") {
      return text;
    }
  }
  return "";
}
