const { Component, Fragment, cacheComponent } = require("../../include/util/common");
const { Icon } = require("../../include/util/lucide");
const { isEncrypted } = require("../../include/hexo/encrypt");
const NavbarBreadcrumb = require("./navbar_breadcrumb");

// 一条顶栏，所有尺寸同一份标记：左侧站名缩写 + 统一面包屑组件，右侧偏好与搜索。顶栏吸顶常驻。
// 首页、归档与 Gallery 共用这份顶栏；站名入口与 Exit 保持同一位置、同一点击范围。
function renderBrand(brand) {
  return String(brand)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      word
        .match(/[A-ZÀ-ɏ]?[^A-Z]*/g)
        .filter(Boolean)
        .map((part) => part[0])
        .join(""),
    )
    .join(".");
}

function collectPosts(collection) {
  const posts = [];
  if (collection?.each) collection.each((post) => posts.push(post));
  else if (typeof collection?.toArray === "function") posts.push(...collection.toArray());
  else if (Array.isArray(collection)) posts.push(...collection);
  return posts;
}

class Navbar extends Component {
  render() {
    const { menu, brand, brandUrl, preferencesTitle, searchTitle, menuTitle, closeTitle, isSearchEnabled, breadcrumb, galleryViews, galleryFilterLabel } = this.props;
    const names = Object.keys(menu);

    return (
      <Fragment>
        <nav class="navbar">
          <div class="navbar-material" aria-hidden="true"></div>
          <div class="navbar-lead">
            {/* 站名缩写打开栏目页；没有栏目时退回到首页链接。 */}
            {names.length ? (
              <button
                type="button"
                class="navbar-brand navbar-menu-toggle"
                data-navbar-menu-trigger
                popovertarget="navbar-menu"
                aria-haspopup="dialog"
                aria-controls="navbar-menu"
                aria-expanded="false"
                aria-label={`${renderBrand(brand)} · ${menuTitle}`}
              >
                {renderBrand(brand)}
              </button>
            ) : (
              <a class="navbar-brand" href={brandUrl} aria-label={brand}>
                {renderBrand(brand)}
              </a>
            )}
            {breadcrumb ? <NavbarBreadcrumb {...breadcrumb} /> : null}
          </div>
          <div class="navbar-actions">
            {galleryFilterLabel ? (
              <button
                type="button"
                class="navbar-item gallery-filter-trigger"
                popovertarget="gallery-filter-sheet"
                data-filter-sheet-trigger
                aria-haspopup="dialog"
                aria-expanded="false"
                title={galleryFilterLabel}
                aria-label={galleryFilterLabel}
              >
                <Icon name="sliders-horizontal" size={18} />
                <span class="gallery-filter-trigger__dot" data-filter-badge hidden></span>
              </button>
            ) : null}
            <button type="button" id="preferences-link" class="navbar-item" title={preferencesTitle} aria-label={preferencesTitle} popovertarget="preference-popup">
              <Icon name="type" size={18} />
            </button>
            {isSearchEnabled ? (
              <button type="button" class="navbar-item search" popovertarget="command-palette" title={searchTitle} aria-label={searchTitle}>
                <Icon name="search" size={18} />
              </button>
            ) : null}
          </div>
        </nav>
        {galleryViews ? (
          <div id="gallery-view-popover" class="popup-card gallery-view-popover" popover="auto" role="dialog" aria-label={galleryViews.menuLabel} data-gallery-view-popover>
            <nav class="gallery-view-menu" aria-label={galleryViews.menuLabel}>
              {galleryViews.views.map((view) => (
                <a
                  key={view.key}
                  class="gallery-view-menu__item"
                  href={view.url}
                  data-gallery-view-link={view.key}
                  aria-current={view.current ? "page" : undefined}
                >
                  <Icon name={view.icon} size={16} />
                  <span class="gallery-view-menu__label">{view.label}</span>
                  {view.count ? <span class="gallery-view-menu__count">{view.count}</span> : null}
                  <span class="gallery-view-menu__check-slot" aria-hidden="true">
                    {view.current ? <Icon name="check" size={14} class="gallery-view-menu__check" /> : null}
                  </span>
                </a>
              ))}
            </nav>
          </div>
        ) : null}
        {/* 栏目页：整屏的一张纸。Exit 与顶栏站名在同一位置；下面是大字栏目名，不编号，
            一律墨色、悬停变灰；外链带一枚斜箭头 */}
        {names.length ? (
          <div class="navbar-menu" id="navbar-menu" popover="auto" role="dialog" tabindex="-1" aria-label={menuTitle}>
            <div class="navbar-menu__bar">
              <button type="button" class="navbar-menu__exit navbar-menu-toggle" popovertarget="navbar-menu" popovertargetaction="hide" aria-label={closeTitle}>
                Exit
              </button>
            </div>
            <nav class="navbar-menu__links" aria-label={menuTitle}>
              {names.map((name, index) => {
                const item = menu[name];
                const external = /^https?:\/\//.test(item.url);
                return (
                  <a
                    class={`navbar-menu__item${item.active ? " is-active" : ""}`}
                    style={`--i:${index}`}
                    href={item.url}
                    aria-current={item.active ? "page" : null}
                    target={external ? "_blank" : null}
                    rel={external ? "noopener" : null}
                  >
                    <span class="navbar-menu__name">{name}</span>
                    {external ? <Icon name="arrow-up-right" size={28} /> : null}
                  </a>
                );
              })}
            </nav>
          </div>
        ) : null}
      </Fragment>
    );
  }
}

module.exports = cacheComponent(Navbar, "common.navbar", (props) => {
  const { config, helper, page } = props;
  const { __ } = helper;
  const { navbar } = config;
  const langKey = helper.language_key(page);

  const currentPath = `/${(page.path || "").replace(/index\.html$/, "")}`;
  const menu = {};
  if (navbar?.menu) {
    Object.keys(navbar.menu).forEach((name) => {
      const rawValue = navbar.menu[name];
      const url = helper.localized_url_for(rawValue, langKey);
      const active = rawValue === "/" ? currentPath === url : currentPath === url || currentPath.startsWith(url);
      menu[name] = { url, active };
    });
  }

  const isPost = page.layout === "post";
  const hasHeadings = /<h[1-6][^>]*\sid=/.test(page.content || "") || !!page.encrypt;
  let breadcrumb =
    isPost && hasHeadings
      ? {
          kind: "article",
          target: "article-panel",
          meta: "0%",
          metaModifier: "progress",
          label: "Contents",
          title: "Contents (Ctrl+T)",
        }
      : null;

  if (helper.is_archive() || helper.is_tag()) {
    const visiblePosts = collectPosts(page.posts).filter((post) => !isEncrypted(post));
    let meta = "";
    if (page.tag) {
      meta = String(visiblePosts.length);
    } else if (visiblePosts.length) {
      const years = [...new Set(visiblePosts.map((post) => String(post.date.year())))].sort((a, b) => Number(b) - Number(a));
      const thisYear = String(new Date().getFullYear());
      const defaultYear = years.includes(thisYear) ? thisYear : years[0];
      meta = `’${defaultYear.slice(-2)}`;
    }
    breadcrumb = {
      kind: "archive",
      target: "archive-topic-picker",
      meta,
      label: "Topics",
      title: "Browse topics",
    };
  }

  let galleryViews = null;
  let galleryFilterLabel = null;
  if (page.gallery) {
    const mode = page.galleryMode || "time";
    const ensureSlash = (url) => (url.endsWith("/") ? url : `${url}/`);
    const topics = page.topics || [];
    const totalPhotoCount = topics.reduce((sum, item) => sum + (item.count || 0), 0) || (page.photos || []).length;
    const views = [
      ["time", "/gallery/", "Photos", "clock", totalPhotoCount],
      ["topics", "/gallery/albums/", "Albums", "layout-grid", topics.length],
      ["map", "/gallery/map/", "Map", "map", page.mappedCount || 0],
    ].map(([key, path, label, icon, count]) => ({
      key,
      url: ensureSlash(helper.localized_url_for(path, langKey)),
      label,
      icon,
      count,
      current: key === (mode === "map" ? "map" : mode === "topics" ? "topics" : mode === "time" ? "time" : ""),
    }));

    const menuLabel = "Switch view";
    const defaultLabel = page.topic ? "Albums" : "Gallery";

    breadcrumb = {
      kind: "gallery",
      target: "gallery-view-popover",
      label: defaultLabel,
      title: menuLabel,
    };
    galleryViews = { menuLabel, views };
    if (mode === "time" || mode === "topic" || mode === "location") {
      galleryFilterLabel = "Filter";
    }
  }

  return {
    menu,
    breadcrumb,
    galleryViews,
    galleryFilterLabel,
    brand: config.home?.title || "",
    brandUrl: helper.localized_url_for("/", langKey),
    preferencesTitle: __("preferences.title"),
    searchTitle: __("palette.title"),
    menuTitle: "Menu",
    closeTitle: "Exit",
    isSearchEnabled: !!config.search,
  };
});
