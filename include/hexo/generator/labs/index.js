const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const { applyExternalLinks, escapeHTML } = require("../../../util/text");
const { getLanguageBasePath, getLanguageKeys } = require("../../../util/i18n");

const DEMOS = [
  { slug: "markdown", legacy: "test_markdown", title: "Markdown" },
  { slug: "shiki", legacy: "shiki_highlight", title: "Shiki" },
  { slug: "mermaid", title: "pele/mermaid" },
  { slug: "elements", legacy: "test_flavored_md", title: "Markdown & HTML", navLabel: "Elements" },
  { slug: "components", legacy: "test_components", title: "Components" },
  { slug: "math", legacy: "math_preview", title: "RaTeX" },
];

function getPreviewSource(slug, text) {
  if (slug === "markdown") return "**Bold** _Italic_ ~~Strikethrough~~";
  if (slug === "shiki") return text.match(/^```python[^\n]*\n[\s\S]*?^```[ \t]*$/m)?.[0] || "";
  if (slug === "mermaid") {
    const diagrams = text.match(/^```mermaid[^\n]*\n[\s\S]*?^```[ \t]*$/gm) || [];
    return diagrams.find((diagram) => /^sequenceDiagram\b/m.test(diagram)) || diagrams[0] || "";
  }
  if (slug === "elements") return text.split(/^## Task Lists\s*$/m)[1]?.split(/^## /m)[0]?.trim() || "";
  if (slug === "components") return text.match(/^```image-group[^\n]*\n[\s\S]*?^```[ \t]*$/m)?.[0] || "";
  return slug === "math" ? text.match(/^\$\$[ \t]*\n[\s\S]*?^\$\$[ \t]*$/m)?.[0] || "" : "";
}

module.exports = (hexo) => {
  let content = null;
  let previews = [];
  const fullConfig = Object.assign({}, hexo.config, hexo.config.theme_config, hexo.theme.config);
  const prefixes = new Set(["", "en/", ...getLanguageKeys(fullConfig).map((key) => getLanguageBasePath(fullConfig, key))]);
  const demos = DEMOS.map(({ slug, title, navLabel }) => ({ slug, title, navLabel, url: `/labs/${slug}/` }));

  async function renderContent() {
    // Use the registered renderer, not a second Markdown pipeline or the post
    // disk cache. This also works with the standalone server's minimal engine.
    const renderer = hexo.extend.renderer.get("md");
    if (typeof renderer?.fn !== "function") throw new Error("Labs requires the theme Markdown renderer.");
    const rendered = await Promise.all(DEMOS.map(async (demo) => {
      const source = path.join(__dirname, "content", `${demo.slug}.md`);
      const text = await fsp.readFile(source, "utf8");
      let html = await renderer.fn.call(hexo, { text, path: source });
      if (hexo.config.external_link?.enable !== false) html = applyExternalLinks(html, hexo.config.url);
      const preview = await renderer.fn.call(hexo, { text: getPreviewSource(demo.slug, text), path: source });
      return { html, preview };
    }));
    content = rendered.map(({ html }) => html);
    previews = rendered.map(({ preview }) => preview);
  }

  // Prepare before the generator pass so Shiki's shared token stylesheet also
  // includes demo-only code. Wiki targets are initialized at the default priority.
  hexo.extend.filter.register("before_generate", renderContent, 20);

  function page(route, title, lab = null, html = "") {
    return {
      path: `${route}index.html`,
      layout: ["labs"],
      data: {
        layout: "labs",
        labs: true,
        lab,
        title,
        lang: "en",
        i18n_lang: "en",
        canonical_url: `/${route}`,
        search: false,
        sitemap: false,
        comments: false,
        labsDemos: demos,
        content: html,
      },
    };
  }

  function redirect(route, href, title) {
    const target = escapeHTML(href);
    const canonical = escapeHTML(new URL(href, hexo.config.url).href);
    return {
      path: `${route}index.html`,
      data: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHTML(title)}</title><meta name="robots" content="noindex"><link rel="canonical" href="${canonical}"><meta http-equiv="refresh" content="0; url=${target}"></head><body><a href="${target}">${escapeHTML(title)}</a><script>location.replace(${JSON.stringify(href)} + location.search + location.hash);</script></body></html>`,
    };
  }

  hexo.extend.generator.register("labs", async () => {
    if (!content) await renderContent();
    const index = page("labs/", "Labs", null, previews.join("\n"));
    index.data.labsDemos = demos.map((demo, position) => ({ ...demo, preview: previews[position] }));
    const routes = [index];
    DEMOS.forEach((demo, index) => {
      routes.push(page(`labs/${demo.slug}/`, demo.title, demo.slug, content[index]));
    });
    for (const prefix of prefixes) {
      if (prefix) {
        routes.push(redirect(`${prefix}labs/`, "/labs/", "Labs"));
        DEMOS.forEach((demo) => routes.push(redirect(`${prefix}labs/${demo.slug}/`, `/labs/${demo.slug}/`, demo.title)));
      }
      DEMOS.forEach((demo) => {
        if (demo.legacy) routes.push(redirect(`${prefix}${demo.legacy}/`, `/labs/${demo.slug}/`, demo.title));
      });
    }
    return routes;
  });

  hexo.extend.filter.register("after_generate", async () => {
    // The dev server intentionally does not clean public/. Remove only stale
    // raw-preview exports once their source posts have actually been migrated.
    for (const demo of DEMOS) {
      if (!demo.legacy) continue;
      for (const prefix of prefixes) {
        const suffix = prefix === "en/" ? "__en" : "";
        const source = path.join(hexo.source_dir, "_posts", `${demo.legacy}${suffix}.md`);
        if (!fs.existsSync(source)) {
          await fsp.rm(path.join(hexo.public_dir, prefix, demo.legacy, "index.md"), { force: true });
        }
      }
    }
  });
};
