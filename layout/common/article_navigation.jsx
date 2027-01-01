const { Component } = require("../../include/util/common");
const { Icon } = require("../../include/util/lucide");

module.exports = class extends Component {
  render() {
    const { neighbors, helper, page, archiveUrl, album, opening = false } = this.props;
    if (!neighbors.previous && !neighbors.next && !archiveUrl && !album) return null;
    const zh = String(helper.language_locale(page)).startsWith("zh");
    const previous = {
      slot: "previous",
      href: neighbors.previous ? helper.url_for(neighbors.previous.path) : null,
      rel: "prev",
      label: neighbors.previous ? (zh ? "上一篇：" : "Previous: ") + neighbors.previous.title : zh ? "没有上一篇文章" : "No previous article",
      icon: "arrow-left",
    };
    const next = {
      slot: "next",
      href: neighbors.next ? helper.url_for(neighbors.next.path) : null,
      rel: "next",
      label: neighbors.next ? (zh ? "下一篇：" : "Next: ") + neighbors.next.title : zh ? "没有下一篇文章" : "No next article",
      icon: "arrow-right",
    };
    const archive = {
      slot: "archive",
      href: archiveUrl,
      label: helper.__("article.back_to_archive"),
      icon: opening ? "corner-up-left" : "archive",
    };
    const camera = album ? {
      slot: "album",
      href: album.url,
      label: (zh ? "相册：" : "Album: ") + album.title,
      icon: "camera",
    } : null;
    const controls = opening ? [previous, next, archive, camera] : [previous, archive, next];

    return (
      <nav class={`article-adjacent${opening ? " article-adjacent--opening" : ""}`} aria-label={zh ? "文章导航" : "Article navigation"}>
        {controls.filter(Boolean).map(({ slot, href, rel, label, icon }) => href ? (
          <a key={slot} class={`article-adjacent__link article-adjacent__link--${slot}`} href={href} rel={rel || null} title={label} aria-label={label}>
            <Icon name={icon} size={18} />
          </a>
        ) : opening ? (
          <button key={slot} type="button" class={`article-adjacent__link article-adjacent__link--${slot}`} disabled title={label} aria-label={label}>
            <Icon name={icon} size={18} />
          </button>
        ) : null)}
      </nav>
    );
  }
};
