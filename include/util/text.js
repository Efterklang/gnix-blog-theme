/**
 * Lightweight string, HTML, URL, date, and TOC utilities replacing hexo-util & moment.
 * Tailored specifically for vluv's site generation without highlight.js / prismjs / moment bloat.
 */

const HTML_ESCAPE_MAP = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const HTML_UNESCAPE_MAP = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
  "&#x2F;": "/",
  "&#47;": "/",
  "&nbsp;": " ",
};

function escapeHTML(str) {
  if (str == null) return "";
  return String(str).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

function unescapeHTML(str) {
  if (str == null) return "";
  return String(str)
    .replace(/&(?:amp|lt|gt|quot|nbsp|#39|#x27|#x2F|#47);/gi, (ent) => HTML_UNESCAPE_MAP[ent] || HTML_UNESCAPE_MAP[ent.toLowerCase()] || ent)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function stripHTML(str) {
  if (str == null) return "";
  return String(str)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]*>/g, "");
}

function encodeURL(str) {
  if (!str) return "";
  try {
    const parsed = new URL(str);
    return parsed.href;
  } catch {
    return encodeURI(unescapeIfEncoded(str));
  }
}

function unescapeIfEncoded(str) {
  try {
    return decodeURI(str);
  } catch {
    return str;
  }
}

function urlFor(targetPath = "/") {
  if (!targetPath) return "/";
  const str = String(targetPath);
  if (/^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(str) || /^(?:mailto|tel|data|javascript):/i.test(str) || str.startsWith("#")) {
    return str;
  }
  let out = str.startsWith("/") ? str : `/${str}`;
  // Preserve pretty URLs (strip trailing index.html only if it wasn't requested explicitly by tag helper)
  return out;
}

function fullUrlFor(siteUrl, targetPath = "/") {
  const base = String(siteUrl || "https://vluv.space/").replace(/\/+$/, "") + "/";
  const str = String(targetPath || "");
  if (/^https?:\/\//i.test(str)) return str;
  const rel = str.replace(/^\/+/, "");
  return new URL(rel, base).href;
}

function slugize(str, { separator = "-", transform = 0 } = {}) {
  if (!str) return "";
  let result = String(str)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\x00-\x1f\x7f]/g, "")
    .replace(/[\s!"#$%&'()*+,./:;<=>?@[\\\]^`{|}~]+/g, separator)
    .replace(new RegExp(`^${escapeRegExp(separator)}+|${escapeRegExp(separator)}+$`, "g"), "");

  if (transform === 1) result = result.toLowerCase();
  else if (transform === 2) result = result.toUpperCase();
  return result;
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Date wrapper compatible with layouts calling `.year()`, `.month()`, `.valueOf()`,
 * `.toDate()`, `.toISOString()`, while backing directly on a native Date.
 * Dates without an explicit timezone in front-matter are parsed in Asia/Shanghai (+08:00),
 * matching `_config.yml` (`timezone: Asia/Shanghai`).
 */
const DEFAULT_TZ_OFFSET_MINUTES = 8 * 60; // Asia/Shanghai (UTC+8, no DST)

function parseFrontmatterDate(raw, fallbackDate) {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return new SiteDate(raw);
  }
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return new SiteDate(new Date(raw));
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed) {
      // Match YYYY-MM-DD or YYYY-MM-DD HH:mm:ss without timezone -> interpret in Asia/Shanghai (+08:00)
      const m = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
      if (m) {
        const [, y, mo, d, h = "0", mi = "0", s = "0"] = m;
        const utcMs = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s)) - DEFAULT_TZ_OFFSET_MINUTES * 60_000;
        return new SiteDate(new Date(utcMs));
      }
      const parsed = new Date(trimmed);
      if (!Number.isNaN(parsed.getTime())) return new SiteDate(parsed);
    }
  }
  return new SiteDate(fallbackDate instanceof Date ? fallbackDate : new Date());
}

class SiteDate {
  constructor(date) {
    this._date = date instanceof Date ? date : new Date(date);
  }

  // Local calendar fields in Asia/Shanghai (UTC+8)
  _tzDate() {
    return new Date(this._date.getTime() + DEFAULT_TZ_OFFSET_MINUTES * 60_000);
  }

  year() {
    return this._tzDate().getUTCFullYear();
  }

  month() {
    return this._tzDate().getUTCMonth();
  }

  date() {
    return this._tzDate().getUTCDate();
  }

  valueOf() {
    return this._date.getTime();
  }

  getTime() {
    return this._date.getTime();
  }

  toDate() {
    return new Date(this._date.getTime());
  }

  toISOString() {
    return this._date.toISOString();
  }

  toJSON() {
    return this._date.toISOString();
  }

  format(fmt = "YYYY-MM-DD") {
    const d = this._tzDate();
    const pad = (n) => String(n).padStart(2, "0");
    const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return fmt
      .replace(/YYYY/g, String(d.getUTCFullYear()))
      .replace(/MMM/g, MONTHS_SHORT[d.getUTCMonth()])
      .replace(/MM/g, pad(d.getUTCMonth() + 1))
      .replace(/DD/g, pad(d.getUTCDate()))
      .replace(/HH/g, pad(d.getUTCHours()))
      .replace(/mm/g, pad(d.getUTCMinutes()))
      .replace(/ss/g, pad(d.getUTCSeconds()));
  }
}

/**
 * Lightweight Query wrapper over Array providing the small subset of Hexo warehouse
 * Query methods used by layouts and generators (.sort, .filter, .toArray, .each, .first, .limit).
 */
class Collection extends Array {
  static fromItems(items) {
    const col = new Collection();
    if (items) col.push(...items);
    return col;
  }

  toArray() {
    return Array.from(this);
  }

  each(fn) {
    this.forEach(fn);
  }

  first() {
    return this[0];
  }

  limit(n) {
    return Collection.fromItems(this.slice(0, n));
  }

  filter(fn) {
    return Collection.fromItems(Array.prototype.filter.call(this, fn));
  }

  sort(orderBy) {
    if (typeof orderBy === "function") {
      return Collection.fromItems(Array.from(this).sort(orderBy));
    }
    if (typeof orderBy === "string") {
      const desc = orderBy.startsWith("-");
      const field = desc ? orderBy.slice(1) : orderBy;
      const dir = desc ? -1 : 1;
      return Collection.fromItems(
        Array.from(this).sort((a, b) => {
          const av = a?.[field]?.valueOf?.() ?? a?.[field] ?? 0;
          const bv = b?.[field]?.valueOf?.() ?? b?.[field] ?? 0;
          if (av < bv) return -1 * dir;
          if (av > bv) return 1 * dir;
          return 0;
        }),
      );
    }
    return this;
  }
}

/**
 * Generate Hexo-compatible nested TOC HTML from rendered article headings.
 * Matches `.toc`, `.toc-item`, `.toc-level-N`, `.toc-link`, `.toc-text`, `.toc-child`.
 */
const HEADING_RE = /<h([1-6])\b([^>]*)>([\s\S]*?)<\/h\1>/gi;
const ID_ATTR_RE = /\bid=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i;

function generateToc(html, { class: className = "toc", max_depth = 6, min_depth = 1 } = {}) {
  if (!html) return "";
  const headings = [];
  for (const match of String(html).matchAll(HEADING_RE)) {
    const level = Number(match[1]);
    if (level < min_depth || level > max_depth) continue;
    const attrs = match[2];
    const idMatch = attrs.match(ID_ATTR_RE);
    const id = idMatch ? idMatch[1] || idMatch[2] || idMatch[3] : "";
    if (!id) continue;
    const text = stripHTML(match[3]).replace(/\s+/g, " ").trim();
    if (!text) continue;
    headings.push({ level, id, text });
  }
  if (!headings.length) return "";

  let result = `<ol class="${className}">`;
  const stack = [];

  for (const heading of headings) {
    const { level, id, text } = heading;
    const href = `#${encodeURIComponent(unescapeHTML(id))}`;
    const itemHtml = `<li class="${className}-item ${className}-level-${level}"><a class="${className}-link" href="${href}"><span class="${className}-text">${escapeHTML(text)}</span></a>`;

    if (stack.length === 0) {
      result += itemHtml;
      stack.push(level);
    } else if (level > stack[stack.length - 1]) {
      result += `<ol class="${className}-child">${itemHtml}`;
      stack.push(level);
    } else {
      while (stack.length > 0 && level < stack[stack.length - 1]) {
        result += "</li></ol>";
        stack.pop();
      }
      if (stack.length > 0 && level === stack[stack.length - 1]) {
        result += `</li>${itemHtml}`;
      } else {
        result += `</li>${itemHtml}`;
        stack.push(level);
      }
    }
  }

  while (stack.length > 0) {
    result += stack.length > 1 ? "</li></ol>" : "</li>";
    stack.pop();
  }
  result += "</ol>";
  return result;
}

/**
 * Add target="_blank" rel="noopener" to external links in rendered HTML
 * (replaces Hexo's built-in external_link filter).
 */
function applyExternalLinks(html, siteUrl) {
  if (!html || !html.includes("<a")) return html;
  let siteHost = "";
  try {
    siteHost = new URL(siteUrl).hostname;
  } catch {}

  return html.replace(/<a\b([^>]*?)href=(["'])(https?:\/\/[^"']+)\2([^>]*)>/gi, (match, before, quote, href, after) => {
    const attrs = `${before} ${after}`;
    if (/\btarget\s*=/i.test(attrs)) return match;
    try {
      const host = new URL(href).hostname;
      if (host === siteHost) return match;
    } catch {
      return match;
    }
    const hasRel = /\brel\s*=/i.test(attrs);
    const relAttr = hasRel ? "" : ' rel="noopener"';
    return `<a${before}href=${quote}${href}${quote} target="_blank"${relAttr}${after}>`;
  });
}

/**
 * Simple titlecase matching Hexo's `titlecase: true` for English post titles.
 * Only touches ASCII word boundaries; CJK strings pass through unchanged.
 */
const SMALL_WORDS = new Set([
  "a", "an", "and", "as", "at", "but", "by", "en", "for", "if", "in",
  "nor", "of", "on", "or", "per", "the", "to", "v", "v.", "vs", "vs.", "via",
]);

function toTitleCase(str) {
  if (!str || typeof str !== "string") return str;
  return str.replace(/[A-Za-z0-9\u00C0-\u00FF]+[^\s-]*/g, (match, index, title) => {
    // Preserve code/path/pseudo-selector tokens like :where, /proc, .env
    if (index > 0 && /[:/.\\]/.test(title.charAt(index - 1))) return match;
    if (
      index > 0 &&
      index + match.length !== title.length &&
      SMALL_WORDS.has(match.toLowerCase()) &&
      title.charAt(index - 2) !== ":" &&
      (title.charAt(index + match.length) !== "-" || title.charAt(index - 1) === "-") &&
      title.charAt(index - 1).search(/[^\s-]/) < 0
    ) {
      return match.toLowerCase();
    }
    if (match.slice(1).search(/[A-Z]|\../) > -1) return match;
    return match.charAt(0).toUpperCase() + match.slice(1);
  });
}

module.exports = {
  Collection,
  SiteDate,
  applyExternalLinks,
  encodeURL,
  escapeHTML,
  fullUrlFor,
  generateToc,
  parseFrontmatterDate,
  slugize,
  stripHTML,
  toTitleCase,
  unescapeHTML,
  urlFor,
};
