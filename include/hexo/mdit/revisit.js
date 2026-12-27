/**
 * "朝花夕拾" / Revisit annotation plugin for markdown-it-ts.
 *
 * Allows attaching later dated reflections or commentary directly to an original phrase
 * in an article, revealed as dated leaves like Home's Archive fan (card deck on touch).
 *
 * Supported syntax:
 * 1. Inline (short note):
 *    [熊血旺]{+ 2026-12-22: 后来刷到都江堰的帖子才知道，原来老板姓熊。}
 *    [熊血旺]{+ 2026-12-22 | 原来老板姓熊。}
 *    [熊血旺]{+ 原来老板姓熊。}
 *
 * 2. Reference-style (longer or multi-date revisits, keeping original prose clean):
 *    路上路过一家[熊血旺][+xiong]。
 *
 *    [+xiong]: 2026-12-22
 *        后来在微信公众号上又刷到了都江堰的帖子，里面对“熊血旺”进行了介绍，问了豆包才确认原来是老板姓熊。
 *
 *    [+xiong]: 2027-03-10
 *        再次路过都江堰，终于进去尝了一次。
 */

const { escapeHTML, stripHTML } = require("../../util/text");

const DEF_START_RE = /^\[\+([^\s[\]]+)\]:[ \t]*(.*)$/;
const DATE_PREFIX_RE = /^(\d{4}(?:[-./]\d{1,2}(?:[-./]\d{1,2})?|年\d{1,2}月(?:\d{1,2}日)?))(?:\s*(?:[|:：]\s*|\s+)(.*)|$)/s;
const BLOCK_INTERRUPT_RE = /^(?:[#>]|[-*+]\s|```|~~~|\[\+|\[\^)/;

const CLOSE_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

function splitDateAndBody(rawText) {
  const text = String(rawText || "").trim();
  if (!text) return { date: "", body: "" };
  const match = text.match(DATE_PREFIX_RE);
  if (!match) return { date: "", body: text };
  return {
    date: match[1].trim(),
    body: (match[2] || "").trim(),
  };
}

function stripIndent(line) {
  if (line.startsWith("\t")) return line.slice(1);
  return line.replace(/^ {1,4}/, "");
}

function getLine(state, line) {
  const start = state.bMarks[line];
  const end = state.eMarks[line];
  return state.src.slice(start, end);
}

function isBlankLine(state, line) {
  return state.bMarks[line] + state.tShift[line] >= state.eMarks[line];
}

function revisitDefRule(state, startLine, endLine, silent) {
  if (state.sCount[startLine] - state.blkIndent >= 4) return false;
  const start = state.bMarks[startLine] + state.tShift[startLine];
  const max = state.eMarks[startLine];
  if (start + 4 > max) return false;
  if (state.src.charCodeAt(start) !== 0x5b || state.src.charCodeAt(start + 1) !== 0x2b) return false;

  const firstRaw = state.src.slice(start, max);
  const match = firstRaw.match(DEF_START_RE);
  if (!match) return false;
  if (silent) return true;

  const id = match[1].trim().toLowerCase();
  const firstRest = match[2].trim();
  const lines = [];
  if (firstRest) lines.push(firstRest);

  let nextLine = startLine + 1;
  while (nextLine < endLine) {
    if (isBlankLine(state, nextLine)) {
      // Look ahead past blank lines: keep them only if followed by an indented continuation line.
      let probe = nextLine + 1;
      while (probe < endLine && isBlankLine(state, probe)) probe++;
      if (probe < endLine && state.sCount[probe] - state.blkIndent >= 2) {
        lines.push("");
        nextLine = probe;
        continue;
      }
      break;
    }

    const indent = state.sCount[nextLine] - state.blkIndent;
    const rawLine = getLine(state, nextLine);
    if (indent >= 2) {
      lines.push(stripIndent(rawLine));
      nextLine++;
      continue;
    }

    const trimmed = rawLine.trim();
    // Allow lazy continuation right after a non-blank first line unless it starts a new block.
    if (lines.length > 0 && lines[lines.length - 1] !== "" && !BLOCK_INTERRUPT_RE.test(trimmed)) {
      lines.push(trimmed);
      nextLine++;
      continue;
    }
    break;
  }

  let date = "";
  let body = "";
  if (lines.length) {
    const firstParsed = splitDateAndBody(lines[0]);
    if (firstParsed.date) {
      date = firstParsed.date;
      const bodyLines = [];
      if (firstParsed.body) bodyLines.push(firstParsed.body);
      bodyLines.push(...lines.slice(1));
      body = bodyLines.join("\n").trim();
    } else {
      body = lines.join("\n").trim();
    }
  }

  if (body) {
    const map = (state.env.revisits ??= Object.create(null));
    (map[id] ??= []).push({ date, body });
  }

  state.line = nextLine;
  return true;
}

function scanBracketed(src, openPos, max) {
  let depth = 0;
  for (let i = openPos; i < max; i++) {
    const ch = src.charCodeAt(i);
    if (ch === 0x5c) {
      i++;
      continue;
    }
    if (ch === 0x5b) depth++;
    else if (ch === 0x5d) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function scanBraced(src, openPos, max) {
  let depth = 0;
  for (let i = openPos; i < max; i++) {
    const ch = src.charCodeAt(i);
    if (ch === 0x5c) {
      i++;
      continue;
    }
    if (ch === 0x7b) depth++;
    else if (ch === 0x7d) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function revisitInlineRule(state, silent) {
  if (state.env?.revisitNested) return false;
  const start = state.pos;
  const max = state.posMax;
  if (start + 4 >= max) return false;
  if (state.src.charCodeAt(start) !== 0x5b) return false; // '['
  if (state.src.charCodeAt(start + 1) === 0x5b) return false; // '[[' wiki-link
  if (start > 0 && state.src.charCodeAt(start - 1) === 0x21) return false; // '![' image

  const labelEnd = scanBracketed(state.src, start, max);
  if (labelEnd < 0 || labelEnd === start + 1) return false;

  const labelSrc = state.src.slice(start + 1, labelEnd);
  if (!labelSrc.trim()) return false;

  const nextPos = labelEnd + 1;
  if (nextPos + 2 >= max) return false;
  const c1 = state.src.charCodeAt(nextPos);
  const c2 = state.src.charCodeAt(nextPos + 1);

  // Form 1: Inline [phrase]{+ 2026-12-22: comment}
  if (c1 === 0x7b && c2 === 0x2b) {
    const closePos = scanBraced(state.src, nextPos, max);
    if (closePos < 0) return false;
    const rawInner = state.src.slice(nextPos + 2, closePos).replace(/\\([{}])/g, "$1").trim();
    const entry = splitDateAndBody(rawInner);
    if (!entry.body) return false;

    if (!silent) {
      const token = state.push("revisit", "", 0);
      token.meta = { labelSrc, entries: [entry] };
    }
    state.pos = closePos + 1;
    return true;
  }

  // Form 2: Reference [phrase][+id]
  if (c1 === 0x5b && c2 === 0x2b) {
    const closePos = state.src.indexOf("]", nextPos + 2);
    if (closePos < 0 || closePos >= max) return false;
    const refId = state.src.slice(nextPos + 2, closePos).trim();
    if (!refId || /[\s[\]]/.test(refId)) return false;
    const entries = state.env?.revisits?.[refId.toLowerCase()];
    if (!entries?.length) return false;

    if (!silent) {
      const token = state.push("revisit", "", 0);
      token.meta = { labelSrc, entries };
    }
    state.pos = closePos + 1;
    return true;
  }

  return false;
}

function revisitPlugin(md) {
  md.block.ruler.before("reference", "revisit_def", revisitDefRule, {
    alt: ["paragraph", "reference"],
  });
  md.inline.ruler.before("link", "revisit_inline", revisitInlineRule);

  md.renderer.rules.revisit = async (tokens, idx, options, env) => {
    const token = tokens[idx];
    const { labelSrc, entries } = token.meta || {};
    if (!labelSrc || !entries?.length) return "";

    const childEnv = { references: { ...(env?.references || {}) }, revisitNested: true };
    const renderInline = async (src) => {
      const inlineTokens = md.parseInline(src, childEnv);
      return md.renderer.renderAsync(inlineTokens, options, childEnv);
    };

    const labelHtml = await renderInline(labelSrc);
    const plainLabel = stripHTML(labelHtml).replace(/\s+/g, " ").trim() || labelSrc;
    const escapedLabel = escapeHTML(plainLabel);

    const renderedEntries = await Promise.all(
      entries.map(async ({ date, body }) => {
        const paragraphs = body
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean);
        const paraHtml = (await Promise.all(paragraphs.map((p) => renderInline(p))))
          .map((html) => `<span class="revisit-entry__p">${html}</span>`)
          .join("");
        const dateHtml = date ? `<span class="revisit-entry__head text-xs"><time class="revisit-entry__date">${escapeHTML(date)}</time></span>` : "";
        return `<span class="revisit-entry" role="listitem" tabindex="-1">${dateHtml}<span class="revisit-popover__quote text-lg">${escapedLabel}</span><span class="revisit-entry__body text-base" tabindex="-1">${paraHtml}</span></span>`;
      }),
    );

    const mark = entries.length > 1 ? `+${entries.length}` : "+";
    return (
      `<span class="revisit">` +
      `<button type="button" class="revisit-trigger" aria-haspopup="dialog" aria-expanded="false">` +
      `<span class="revisit-trigger__text">${labelHtml}</span>` +
      `<sup class="revisit-mark" aria-hidden="true">${mark}</sup>` +
      `</button>` +
      `<span class="revisit-popover text-base" role="dialog" aria-label="${escapedLabel}" tabindex="-1" data-revisit-count="${entries.length}">` +
      `<span class="revisit-popover__sheet-head">` +
      `<span class="revisit-popover__sheet-title text-base">朝花夕拾</span>` +
      `<button type="button" class="revisit-popover__close" aria-label="Close annotation">${CLOSE_ICON_SVG}</button>` +
      `</span>` +
      `<span class="revisit-popover__list" role="list" tabindex="-1">${renderedEntries.join("")}</span>` +
      `</span>` +
      `</span>`
    );
  };
}

module.exports = revisitPlugin;
