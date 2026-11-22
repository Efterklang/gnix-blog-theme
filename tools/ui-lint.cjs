const fs = require("node:fs");
const path = require("node:path");

const THEME_ROOT = path.resolve(__dirname, "..");
const UI_DIRECTORIES = ["layout", "source/css", "source/js"];
const EXCLUDED = /(?:^|\/)(?:vendor|host|data|live2d_Asoul)(?:\/|$)|\.min\./;
const DECORATIVE_CLASS = /(?:^|[-_])(?:eyebrow|kicker|overline|tagline|intro|endcap)(?:$|[-_])|(?:panel|section|chapter)[-_]+(?:index|number)(?:$|[-_])|^changelog-end$/;
const SELECT_ARROW_CLASS = /select[-_][\w-]*(?:chevron|arrow|caret)|select-(?:chevron|arrow|caret)/;

// These two paragraphs are the author's biography and description of the site,
// which are page content, rather than explanations added around a UI control.
const CONTENT_CLASSES = new Set(["home-hero__intro", "home-hero__intro--muted"]);

function walk(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(file) : /\.(?:jsx|js|cjs|mjs|tsx|ts|html|css)$/.test(file) ? [file] : [];
  });
}

function lintUi({ root = THEME_ROOT } = {}) {
  const files = UI_DIRECTORIES.flatMap((directory) => walk(path.join(root, directory)))
    .filter((file) => !EXCLUDED.test(path.relative(root, file).replaceAll(path.sep, "/"))).sort();
  const sources = files.map((file) => ({ file, source: fs.readFileSync(file, "utf8") }));
  if (!sources.length) throw new Error(`No UI source files found in ${root}.`);
  const css = sources.filter(({ file }) => file.endsWith(".css"));
  const errors = [];
  const reported = new Set();
  function report(file, source, index, rule, message) {
    const line = source.slice(0, index).split("\n").length;
    const relative = path.relative(root, file).replaceAll(path.sep, "/");
    const key = `${relative}:${line}:${rule}:${message}`;
    if (reported.has(key)) return;
    reported.add(key);
    errors.push({ file: relative, line, rule, message });
  }

  function checkClass(file, source, index, className) {
    if (DECORATIVE_CLASS.test(className) && !CONTENT_CLASSES.has(className)) {
      report(file, source, index, "UI001", `Remove explanatory/decorative element .${className}; keep the title, content and controls.`);
    }
    if (SELECT_ARROW_CLASS.test(className)) {
      report(file, source, index, "UI003", `Remove the redundant select arrow .${className}.`);
    }
  }

  function hidesSelectArrow(classes) {
    return css.some(({ source }) => {
      const clean = source.replace(/\/\*[\s\S]*?\*\//g, "");
      return [...clean.matchAll(/([^{}]+)\{([^{}]*)/g)].some((match) => {
        const [selectors, declarations] = [match[1], match[2]];
        const targetsSelect = selectors.split(",").some((selector) => {
          const trimmed = selector.trim();
          if (/^select$/.test(trimmed)) return true;
          return classes.some((className) => trimmed === `.${className}`);
        });
        return targetsSelect && /(?:^|;)\s*(?:-webkit-)?appearance\s*:\s*none\s*(?:;|$)/.test(declarations);
      });
    });
  }

  for (const { file, source } of sources) {
    if (file.endsWith(".css")) {
      // Scan selectors only; prose, filenames and URLs are not UI elements.
      for (const block of source.matchAll(/([^{}]+)\{/g)) {
        for (const match of block[1].matchAll(/\.([a-zA-Z][\w-]*)/g)) checkClass(file, source, block.index + match.index, match[1]);
      }
      for (const block of source.matchAll(/([^{}]+)\{([^{}]*)/g)) {
        if (/\bselect\b/.test(block[1]) && /(?:background(?:-image)?\s*:[^;]*url\(|content\s*:\s*["'][↓⌄▾▼])/i.test(block[2])) {
          report(file, source, block.index, "UI003", "Remove the replacement arrow from the select CSS rule.");
        }
      }
      continue;
    }
    for (const match of source.matchAll(/\b(?:class|className)\s*=\s*\{?\s*["'`]([^"'`]*)["'`]/g)) {
      for (const className of match[1].split(/\s+/)) checkClass(file, source, match.index, className);
    }
    // Metadata descriptions and user-written article/card content are outside
    // this rule. It targets visible explanatory paragraphs in UI templates.
    for (const match of source.matchAll(/<p\b[^>]*>\s*\$?\{\s*(?:description\b|(?:text|labels|translation)\.(?:intro|description|tagline|end|autosave_note)\b|(?:t|helper\.__)\(["'][^"']*(?:_description|autosave_note)["'])/g)) {
      report(file, source, match.index, "UI002", "Remove the explanatory UI paragraph; use a concise control label instead.");
    }
    for (const match of source.matchAll(/<select\b([^>]*)>/g)) {
      const classes = (match[1].match(/\b(?:class|className)\s*=\s*["']([^"']*)["']/)?.[1] || "").split(/\s+/).filter(Boolean);
      if (!hidesSelectArrow(classes)) report(file, source, match.index, "UI004", "Select must have an explicit appearance: none rule; no native or replacement arrow.");
    }
  }
  return { errors, checked: sources.length };
}

function assertUiLint(options) {
  const result = lintUi(options);
  if (result.errors.length) {
    const details = result.errors.map((issue) => `${issue.file}:${issue.line} ${issue.rule} ${issue.message}`).join("\n");
    throw new Error(`UI lint failed (${result.errors.length} issues):\n${details}`);
  }
  return result;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== "--root")) {
    console.error("Usage: node tools/ui-lint.cjs [--root theme-directory]");
    process.exitCode = 2;
  } else {
    try {
      const result = assertUiLint(args.length ? { root: path.resolve(args[1]) } : undefined);
      console.log(`UI lint passed (${result.checked} files).`);
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}

module.exports = { lintUi, assertUiLint };
