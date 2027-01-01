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

function hasClass(node, name) {
  const classes = node.properties?.className ?? node.properties?.class;
  return Array.isArray(classes) ? classes.includes(name) : String(classes || "").split(/\s+/).includes(name);
}

function visitElements(node, visit) {
  if (node.type === "element") visit(node);
  for (const child of node.children || []) visitElements(child, visit);
}

function whitespaceWithIndentGuides(transformer) {
  return {
    ...transformer,
    root(root) {
      const prefixes = [];
      visitElements(root, (line) => {
        if (!hasClass(line, "line")) return;
        const prefix = [];
        while (line.children.length && (hasClass(line.children[0], "indent") || hasClass(line.children[0], "line-number"))) {
          prefix.push(line.children.shift());
        }
        if (prefix.length) prefixes.push([line, prefix]);
      });
      // Whitespace splitting must not split guides or inspect their empty spans.
      try {
        transformer.root.call(this, root);
      } finally {
        for (const [line, prefix] of prefixes) line.children.unshift(...prefix);
      }
    },
  };
}

let shikiRuntime = null;
function getShikiRuntime() {
  if (shikiRuntime) return shikiRuntime;
  const { codeToHtml } = require("shiki");
  const t = require("@shikijs/transformers");
  const { transformerColorizedBrackets } = require("@shikijs/colorized-brackets");
  const { transformerColorHighlight } = require("@shikijs/transformers/color-highlight");
  const { transformerInlayIconify } = require("@shikijs/transformers/inlay-iconify");
  const iconMasks = new Map();
  const colorHighlight = transformerColorHighlight();
  colorHighlight.span = function (node) {
    const style = node.properties.style;
    if (typeof style !== "string" || !style.includes("background-color:")) return;
    const foreground = style.match(/(?:^|;)color:([^;]+)/)?.[1];
    if (!foreground) return;
    this.addClassToHast(node, "shiki-color-highlight");
    node.properties.style = `${style};--color-highlight-foreground:${foreground}`;
  };
  const fold = t.transformerNotationFold({ defaultOpen: false, matchRegion: false });
  fold.root = function (root) {
    visitElements(root, (node) => {
      if (node.tagName !== "details" || !hasClass(node, "fold")) return;
      const summary = node.children.find((child) => child.tagName === "summary" && hasClass(child, "fold-summary"));
      if (!summary) return;
      let lines = 0;
      for (const child of node.children) {
        if (child !== summary) visitElements(child, (line) => { if (hasClass(line, "line")) lines++; });
      }
      const count = `${lines} ${lines === 1 ? "line" : "lines"}`;
      if (!summary.children.length) {
        summary.properties["aria-label"] = `Toggle folded code, ${count}`;
        summary.children.push({ type: "text", value: "…" });
      }
      summary.children = [
        { type: "element", tagName: "span", properties: { className: ["fold-label"] }, children: summary.children },
        { type: "text", value: " " },
        { type: "element", tagName: "span", properties: { className: ["fold-count"] }, children: [{ type: "text", value: count }] },
      ];
    });
  };
  const lineNumbers = t.transformerRenderLineNumber();
  const optionalTransformers = {
    "line-numbers": {
      name: lineNumbers.name,
      code(code) {
        let line = 0;
        for (const node of code.children) {
          if (node.type === "element" && node.tagName === "span") lineNumbers.line.call(this, node, ++line);
        }
      },
    },
    "remove-comments": t.transformerRemoveComments(),
  };
  const transformers = [
    t.transformerCompactLineOptions(),
    t.transformerMetaHighlight({ classActivePre: "has-highlighted" }),
    t.transformerMetaWordHighlight(),
    t.transformerMetaMap({ classMap: { highlight: "highlighted", hl: "highlighted" }, classActivePre: "has-highlighted" }),
    t.transformerMetaDiff(),
    t.transformerMetaFocus(),
    t.transformerMetaErrorLevel(),
    t.transformerNotationDiff(),
    t.transformerNotationErrorLevel(),
    t.transformerNotationFocus(),
    t.transformerNotationHighlight(),
    t.transformerNotationWordHighlight(),
    fold,
    t.transformerRenderIndentGuides(),
    t.transformerRemoveLineBreak(),
    t.transformerRemoveNotationEscape(),
    whitespaceWithIndentGuides(t.transformerRenderWhitespace()),
    colorHighlight,
    transformerInlayIconify({
      collections: ["lucide"],
      getElementProps(_name, { icon }) {
        let mask = iconMasks.get(icon);
        if (!mask) {
          try {
            const { Icon } = require("../../util/lucide");
            const { renderToString } = require("inferno-server");
            mask = `url('data:image/svg+xml,${encodeURIComponent(renderToString(Icon({ name: icon })))}')`;
            iconMasks.set(icon, mask);
          } catch {
            return null;
          }
        }
        return { class: "shiki-inlay-iconify", style: `--iconify-icon:${mask}`, "aria-hidden": "true" };
      },
    }),
    transformerColorizedBrackets({
      themes: {
        [monoDark.name]: ["#90bce9", "#e4a0bf", "#e9b082", "#ef958e"],
        [monoLight.name]: ["#32618e", "#8a4066", "#925a25", "#9a3936"],
      },
    }),
  ];
  shikiRuntime = { codeToHtml, transformers, optionalTransformers };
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

const RE_LINE = /<span class="line(?:\s|")/g;
const RE_TOKEN_STYLE = /<span\b([^>]*?)\sstyle="([^"]*--shiki-[^"]*)"([^>]*)>/g;
const RE_FENCE_META = /(?:^|\s)(?:\{[\d,-]+\}|(?:highlight|hl|add|remove|focus|error|warning|info)=\{[\d,-]+\}|\{indent:(?:\d+|false)\}|\/(?:\\.|[^/])+\/|line-numbers|remove-comments)(?=\s|$)/g;
const CACHE_VERSION = `v4-${require("shiki/package.json").version}`;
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
  return html.replace(RE_TOKEN_STYLE, (_, before, style, after) => {
    const cls = classForStyle(style);
    const attrs = `${before}${after}`;
    if (/\sclass="/.test(attrs)) return `<span${attrs.replace(/\sclass="([^"]*)"/, (_match, names) => ` class="${names} ${cls}"`)}>`;
    return `<span${attrs} class="${cls}">`;
  });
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
  if (showLang && lang) left += `<span class="code-lang">${escapeHtml(lang.toUpperCase())}</span>`;
  if (showTitle && title) {
    const escapedTitle = escapeHtml(title);
    const separator = Math.max(title.lastIndexOf("/"), title.lastIndexOf("\\"));
    if (separator >= 0 && separator < title.length - 1) {
      left += `<span class="code-title code-title--path" title="${escapedTitle}"><span class="code-title__path">${escapeHtml(title.slice(0, separator + 1))}</span><span class="code-title__filename">${escapeHtml(title.slice(separator + 1))}</span></span>`;
    } else {
      left += `<span class="code-title" title="${escapedTitle}">${escapedTitle}</span>`;
    }
  }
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

function parseFenceInfo(info) {
  const raw = info.trim();
  const lang = raw.split(/\s+/, 1)[0] || "";
  const meta = [];
  const title = raw.slice(lang.length).trim().replace(RE_FENCE_META, (part) => {
    meta.push(part.trim());
    return " ";
  }).replace(/\s+/g, " ").trim();
  return { lang, title, meta: meta.join(" ") };
}

function resolveTransformers(names, meta) {
  const { transformers, optionalTransformers } = getShikiRuntime();
  const selected = names ? names.map((name) => transformers.find((tr) => tr.name === name)).filter(Boolean) : [...transformers];
  for (const [flag, transformer] of Object.entries(optionalTransformers)) {
    if (!names?.includes(transformer.name) && !new RegExp(`(?:^|\\s)${flag}(?=\\s|$)`).test(meta)) continue;
    if (flag === "remove-comments") selected.unshift(transformer);
    else selected.push(transformer);
  }
  return selected;
}

async function highlightCached(code, lang, opts) {
  const cache = loadDiskCache();
  const key = createHash("sha256")
    .update(JSON.stringify([opts.structure || "block", lang, code, opts.meta || "", opts.transformerNames || null]))
    .digest("base64url");
  const hit = cache.entries[key];
  if (hit) return hit;

  const { codeToHtml } = getShikiRuntime();
  const transformers = opts.structure === "inline" ? undefined : resolveTransformers(opts.transformerNames, opts.meta || "");
  const options = {
    lang,
    themes: opts.themes,
    transformers,
    structure: opts.structure,
    meta: { __raw: opts.meta || "" },
    includeExplanation: transformers?.some((tr) => tr.name === "@shikijs/transformers:remove-comments") ? true : undefined,
  };
  let raw;
  try {
    raw = await codeToHtml(code, options);
  } catch {
    console.warn(`[shiki] Language \`${lang}\` is not supported, falling back to \`txt\`.`);
    raw = await codeToHtml(code, { ...options, lang: "txt" });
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
    const { lang, title, meta } = parseFenceInfo(token.info);

    if (cfg.excludes.includes(lang)) {
      return `<pre><code class="${lang}">${escapeHtml(code)}</code></pre>`;
    }
    const normalizedCode = code.replace(/\r?\n$/, "");
    const mappedLang = cfg.aliases[lang] || lang;
    let codeHtml = await highlightCached(normalizedCode, mappedLang, {
      themes: cfg.themes,
      transformerNames: cfg.transformerNames,
      meta,
    });
    codeHtml = codeHtml.replace(/<pre[^>]*>/, (match) => match.replace(/\s*style\s*=\s*"[^"]*"\s*tabindex="0"/, ""));

    const shikiToolsHtml = createShikiTools(lang, title, cfg.toolbarItems);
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
