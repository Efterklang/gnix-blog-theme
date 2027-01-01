// Keep early resource discovery and body entry points in sync. Optional article
// styles are blocking only on pages that use them, including encrypted content.
const { isChangelogPage } = require("./changelog");

function getPageAssets(page, helper) {
  const article = !page.labs && (helper.is_post() || helper.is_page());
  const archive = helper.is_archive() || helper.is_tag();
  const content = page.content || "";
  const styles = ["/css/default.css"];
  const modules = ["/js/main.js"];
  const dependencies = [];
  if (article || (page.labs && page.lab)) styles.push("/css/reading-nav.css");

  if (isChangelogPage(page)) {
    styles.push("/css/changelog.css");
    modules.push("/js/components/x-changelog.js");
    dependencies.push("/js/data/changelog-data.js", "/js/components/changelog-template.js");
  } else if (article || (page.labs && page.lab)) {
    styles.push("/css/article.css", "/css/annotation-popover.css");
    modules.push("/js/article.js");
    if (article && helper.is_post()) modules.push("/js/article-opening.js");
    dependencies.push("/js/scroll-reveal.js", "/js/wiki-link.js", "/js/components/annotation-popover.js");
    if (page.encrypt || /gallery\.vluv\.space|\/gallery\/|gallery-topic-link/.test(content)) {
      styles.push("/css/fullscreen-preview.css", "/css/gallery-preview.css");
      modules.push("/js/gallery-preview.js");
      dependencies.push("/js/components/fullscreen-preview.js");
    }
    if (page.encrypt || /class=["'][^"']*\bcallout\b/.test(content)) styles.push("/css/callout_blocks.css");
    if (page.encrypt || /class=["'][^"']*\bshiki\b/.test(content)) styles.push("/css/shiki/shiki.css", "/css/shiki/tokens.css");
    if (page.encrypt || content.includes("mermaid-container")) styles.push("/css/optional/mermaid.css");
  }
  if (archive) {
    styles.push("/css/archive.css");
    modules.push("/js/archive.js");
    dependencies.push("/js/crypto.js");
  }
  if (page.status) styles.push("/css/status.css");
  if (page.preferences) styles.push("/css/preferences.css");
  if (page.home) {
    styles.push("/css/home.css", "/css/fullscreen-preview.css", "/css/gallery-preview.css");
    modules.push("/js/home.js", "/js/gallery-preview.js");
    dependencies.push("/js/components/fullscreen-preview.js");
  }
  if (page.gallery) {
    styles.push("/css/gallery.css");
    modules.push("/js/gallery.js");
    dependencies.push("/js/gallery-image-queue.js", "/js/gallery-filters.js", "/js/gallery-spring.js", "/js/gallery-zoom.js", "/js/gallery-viewer.js");
    if (page.galleryMode === "map") {
      styles.push("/css/vendor/maplibre-gl.min.css");
      modules.push("/js/gallery-map.js");
    }
  }
  if (page.labs) {
    if (!page.lab) {
      styles.push("/css/article.css");
      if (/class=["'][^"']*\bshiki\b/.test(content)) styles.push("/css/shiki/shiki.css", "/css/shiki/tokens.css");
      if (content.includes("mermaid-container")) styles.push("/css/optional/mermaid.css");
    }
    styles.push("/css/labs.css");
    if (page.lab) modules.push("/js/labs.js");
    if (/class=["'][^"']*\baccordion-item\b/.test(content)) styles.push("/css/optional/accordion.css");
    for (const script of content.matchAll(/<script\b[^>]*\bsrc=["'](\/js\/components\/[^"']+)["'][^>]*>/g)) dependencies.push(script[1]);
    if (content.includes("<image-group")) dependencies.push("/js/components/image-group.js");
  }
  if (archive) styles.push("/css/navigation-picker.css");
  if (page.graph) {
    styles.push("/css/graph.css");
    modules.push("/js/graph.js");
  }
  if (page.encrypt) {
    styles.push("/css/encrypt.css");
    modules.push("/js/decrypt.js");
    dependencies.push("/js/crypto.js");
  }
  styles.push("/css/responsive.css");
  return { styles, modules, modulepreloads: [...new Set([...modules, ...dependencies])] };
}

module.exports = { getPageAssets };
