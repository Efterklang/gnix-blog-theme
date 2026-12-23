const { createHash } = require("node:crypto");
const { existsSync, mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join } = require("node:path");
const { monoDark, monoLight } = require("./shiki-mono");

const THEMES = {
  light: "catppuccin-latte",
  dark: "catppuccin-mocha",
  song: "everforest-light",
  "nord-light": "github-light",
  nord: "nord",
  tokyo: "tokyo-night",
  rose: "rose-pine",
  "mono-dark": monoDark,
  "mono-light": monoLight,
};

let shikiRuntime = null;
function getShikiRuntime() {
  if (shikiRuntime) return shikiRuntime;
  const { codeToHtml } = require("shiki");
  const t = require("@shikijs/transformers");
  const { transformerColorizedBrackets } = require("@shikijs/colorized-brackets");
  const transformers = [
    t.transformerCompactLineOptions(),
    t.transformerMetaHighlight(),
    t.transformerMetaWordHighlight(),
    t.transformerNotationDiff(),
    t.transformerNotationErrorLevel(),
    t.transformerNotationFocus(),
    t.transformerNotationHighlight(),
    t.transformerNotationWordHighlight(),
    t.transformerRemoveLineBreak(),
    t.transformerRemoveNotationEscape(),
    t.transformerRenderWhitespace(),
    transformerColorizedBrackets({
      themes: {
        [monoDark.name]: ["#90bce9", "#e4a0bf", "#e9b082", "#ef958e"],
        [monoLight.name]: ["#32618e", "#8a4066", "#925a25", "#9a3936"],
      },
    }),
  ];
  shikiRuntime = { codeToHtml, transformers };
  return shikiRuntime;
}

const SVG_WRAP =
  '<label class="toggle-wrap" title="Toggle Wrap" aria-label="Toggle word wrap"><input type="checkbox" hidden><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m16 16-3 3 3 3"/><path d="M3 12h14.5a1 1 0 0 1 0 7H13"/><path d="M3 19h6"/><path d="M3 5h18"/></svg></label>';
const SVG_COPY =
  '<div class="copy-notice"></div><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="copy-button"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/><path d="M16 4h2a2 2 0 0 1 2 2v4"/><path d="M21 14H11"/><path d="m15 10-4 4 4 4"/></svg>';
const SVG_EXPAND =
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="expand-icon"><path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/></svg>';
const SVG_COLLAPSE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="collapse-icon"><path d="m7 20 5-5 5 5"/><path d="m7 4 5 5 5-5"/></svg>';

const RE_LINE = /<span class="line/g;
const RE_TOKEN_STYLE = /<span style="([^"]*--shiki-[^"]*)"/g;
const CACHE_VERSION = "v2";
const CACHE_PATH = join(tmpdir(), "gnix-build-cache", "shiki-cache.json");

// Global deduplicated Shiki token style registry -> emitted once as /css/shiki/tokens.css
const tokenClassMap = new Map(); // styleStr -> className
let diskCache = null;
let cacheDirty = false;

function loadDiskCache() {
  if (diskCache) return diskCache;
  try {
    if (existsSync(CACHE_PATH)) {
      const parsed = JSON.parse(readFileSync(CACHE_PATH, "utf8"));
      if (parsed && parsed.v === CACHE_VERSION && parsed.entries) {
        diskCache = parsed;
        if (parsed.classes) {
          for (const [cls, style] of Object.entries(parsed.classes)) tokenClassMap.set(style, cls);
        }
        return diskCache;
      }
    }
  } catch {
    // Ignore corrupt cache and rebuild cleanly.
  }
  diskCache = { v: CACHE_VERSION, classes: {}, entries: {} };
  return diskCache;
}

function saveShikiCache() {
  if (!cacheDirty || !diskCache) return;
  try {
    mkdirSync(dirname(CACHE_PATH), { recursive: true });
    const classes = {};
    for (const [style, cls] of tokenClassMap) classes[cls] = style;
    diskCache.classes = classes;
    writeFileSync(CACHE_PATH, JSON.stringify(diskCache));
    cacheDirty = false;
  } catch {
    // Cache persistence is best-effort.
  }
}

function classForStyle(style) {
  let cls = tokenClassMap.get(style);
  if (!cls) {
    cls = `_s${tokenClassMap.size.toString(36)}`;
    tokenClassMap.set(style, cls);
    cacheDirty = true;
  }
  return cls;
}

// Replace repeated 9-theme inline style attributes with compact CSS classes (~20x smaller HTML).
function extractTokenClasses(html) {
  return html.replace(RE_TOKEN_STYLE, (_, style) => `<span class="${classForStyle(style)}"`);
}

function getShikiTokensCss() {
  loadDiskCache();
  let css = "";
  for (const [style, cls] of tokenClassMap) {
    css += `.${cls}{${style}}`;
  }
  return css;
}

function escapeHtml(code) {
  return code.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function createShikiTools(lang, title, { lang: showLang, title: showTitle, wrapToggle, copyButton }) {
  let left = '<div class="left">';
  if (showLang && lang) left += `<span class="code-lang">${lang.toUpperCase()}</span>`;
  if (showTitle && title) left += `<span class="code-title">${title}</span>`;
  left += "</div>";
  let right = '<div class="right">';
  if (wrapToggle) right += `\n${SVG_WRAP}`;
  if (copyButton) right += `\n${SVG_COPY}`;
  right += "\n</div>";
  return `<div class="shiki-tools">${left}${right}</div>`;
}

function computeCollapseAttributes(cfg, codeHtml) {
  const codeLines = (codeHtml.match(RE_LINE) || []).length;
  const shouldCollapse = cfg.collapseConfig.enable && codeLines > cfg.collapseConfig.maxLines;
  return {
    expandButton: shouldCollapse ? `<div class="code-expand-btn">${SVG_EXPAND}${SVG_COLLAPSE}</div>` : "",
    collapseAttrs: shouldCollapse ? ` data-collapsible="true" data-max-lines="${cfg.collapseConfig.maxLines}" data-total-lines="${codeLines}"` : "",
  };
}

function parseConfig(renderOptions) {
  const options = renderOptions || {};
  const { toolbar_items: ti = {} } = options;
  const maxLines = options.code_collapse != null ? options.code_collapse : 30;
  return {
    themes: THEMES,
    excludes: options.exclude_languages || ["mermaid"],
    aliases: options.language_aliases || {},
    collapseConfig: { enable: maxLines > 0, maxLines },
    transformerNames: !options.transformers || options.transformers.includes("all") ? null : options.transformers,
    toolbarItems: {
      lang: ti.lang != null ? ti.lang : true,
      title: ti.title != null ? ti.title : true,
      wrapToggle: ti.wrapToggle != null ? ti.wrapToggle : true,
      copyButton: ti.copyButton != null ? ti.copyButton : true,
    },
  };
}

function resolveTransformers(names) {
  const { transformers } = getShikiRuntime();
  if (!names) return transformers;
  return names.map((name) => transformers.find((tr) => tr.name === name)).filter(Boolean);
}

async function highlightCached(code, lang, opts) {
  const cache = loadDiskCache();
  const key = createHash("sha256")
    .update(`${opts.structure || "block"}\0${lang}\0${code}`)
    .digest("base64url");
  const hit = cache.entries[key];
  if (hit) return hit;

  const { codeToHtml } = getShikiRuntime();
  const transformers = opts.structure === "inline" ? undefined : resolveTransformers(opts.transformerNames);
  let raw;
  try {
    raw = await codeToHtml(code, { lang, themes: opts.themes, transformers, structure: opts.structure });
  } catch {
    console.warn(`[shiki] Language \`${lang}\` is not supported, falling back to \`txt\`.`);
    raw = await codeToHtml(code, { lang: "txt", themes: opts.themes, transformers, structure: opts.structure });
  }
  const html = extractTokenClasses(raw);
  cache.entries[key] = html;
  cacheDirty = true;
  return html;
}

function renderCode(md, renderOptions) {
  const cfg = parseConfig(renderOptions);

  md.renderer.rules.fence = async (tokens, idx) => {
    const token = tokens[idx];
    if (!token) return "";

    const code = token.content;
    const lang = token.info.split(/\s+/)[0] || "";
    const attrs = token.info.split(/\s+/).slice(1).join(" ");

    if (cfg.excludes.includes(lang)) {
      return `<pre><code class="${lang}">${escapeHtml(code)}</code></pre>`;
    }
    const normalizedCode = code.replace(/\r?\n$/, "");
    const mappedLang = cfg.aliases[lang] || lang;
    let codeHtml = await highlightCached(normalizedCode, mappedLang, {
      themes: cfg.themes,
      transformerNames: cfg.transformerNames,
    });
    codeHtml = codeHtml.replace(/<pre[^>]*>/, (match) => match.replace(/\s*style\s*=\s*"[^"]*"\s*tabindex="0"/, ""));

    const shikiToolsHtml = createShikiTools(lang || "", attrs || "", cfg.toolbarItems);
    const { expandButton, collapseAttrs } = computeCollapseAttributes(cfg, codeHtml);
    return `<figure class="shiki" ${collapseAttrs}> ${shikiToolsHtml} ${codeHtml}${expandButton} </figure>`;
  };

  md.renderer.rules.code_inline = async (tokens, idx, _options, _env, self) => {
    const token = tokens[idx];
    if (!token) return "";

    const content = token.content.trim();
    const match = content.match(/^\{(\w+)\}\s+(.+)$/);
    if (match === null) {
      return `<code${self.renderAttrs(token)}>${escapeHtml(content)}</code>`;
    }
    const [, lang, code] = match;
    if (!lang || !code) return `<code>${content}</code>`;
    const highlighted = await highlightCached(code, lang, { themes: cfg.themes, structure: "inline" });
    return `<code${self.renderAttrs(token)}>${highlighted}</code>`;
  };
}

module.exports = renderCode;
module.exports.default = renderCode;
module.exports.getShikiTokensCss = getShikiTokensCss;
module.exports.saveShikiCache = saveShikiCache;
