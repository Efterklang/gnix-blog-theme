const { Component, Fragment, cacheComponent } = require("../../include/util/common");
const { Icon } = require("../../include/util/lucide");

// 一条顶栏，所有尺寸同一份标记：左侧站名缩写，右侧偏好与搜索。顶栏吸顶常驻。
// 首页、归档与 Gallery 共用这份顶栏；站名入口与 Exit 保持同一位置、同一点击范围。
// 文章页的站名后多一节「语境」：站名 / 阅读进度与当前位置（首屏是 Contents，正文显示当前小节名称，
// 由 article.js 更新），点它弹出文章目录 #article-panel（见 common/article.jsx）；
// ≥1280 目录常驻在页面左栏，点它收起 / 展开目录
// 站名缩写：每个词按大写字母切段，只留各段首字母，词与词之间一个点——「GnixAij Oag」→「GA.O」。
// 站名缩写打开栏目菜单；没有栏目菜单时作为首页链接。
function renderBrand(brand) {
  return String(brand).trim().split(/\s+/).filter(Boolean)
    .map((word) => word.match(/[A-Z\u00c0-\u024f]?[^A-Z]*/g).filter(Boolean).map((part) => part[0]).join(""))
    .join(".");
}

class Navbar extends Component {
  render() {
    const { menu, brand, brandUrl, preferencesTitle, searchTitle, menuTitle, closeTitle, isSearchEnabled, context, galleryFilterLabel } = this.props;
    const names = Object.keys(menu);
    const picker = context?.kind === "archive";
    const galleryViews = context?.kind === "gallery-views";
    const contextTarget = galleryViews ? "gallery-view-popover" : picker ? "archive-topic-picker" : "article-panel";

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
            {context ? (
              <Fragment>
                <span class="navbar-lead__sep" aria-hidden="true" data-archive-topic-separator={context.kind === "archive" ? "" : undefined}>
                  /
                </span>
                <button
                  type="button"
                  class={`navbar-context${picker ? " navbar-context--picker" : ""}`}
                  popovertarget={contextTarget}
                  aria-haspopup="dialog"
                  aria-controls={contextTarget}
                  aria-expanded="false"
                  title={picker || galleryViews ? context.menuLabel : `${context.label} (Ctrl+T)`}
                  data-gallery-view-trigger={galleryViews ? "" : undefined}
                  data-archive-topic-trigger={context.kind === "archive" ? "" : undefined}
                >
                  {picker || galleryViews ? null : <span class="navbar-context__progress">0%</span>}
                  <span class="navbar-context__label" data-default={context.label}>
                    {context.label}
                  </span>
                </button>
              </Fragment>
            ) : null}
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
          <div id="gallery-view-popover" class="popup-card gallery-view-popover" popover="auto" role="dialog" aria-label={context.menuLabel} data-gallery-view-popover>
            <nav class="gallery-view-menu" aria-label={context.menuLabel}>
              {context.views.map((view) => (
                <a
                  key={view.key}
                  class="gallery-view-menu__item"
                  href={view.url}
                  data-gallery-view-link={view.key}
                  aria-current={view.current ? "page" : undefined}
                >
                  <Icon name={view.icon} size={16} />
                  <span class="gallery-view-menu__label">{view.label}</span>
                  {view.current ? <Icon name="check" size={15} class="gallery-view-menu__check" /> : null}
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

  // 当前栏目：页路径去掉 index.html 后与菜单项比对。首页只在根路径点亮，
  // 其余按前缀匹配；外链（travellings）不是路径，永远不会亮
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

  // 文章页（post）的语境节：只在有目录（有标题，或加密、解密后才有标题）时出现；文章信息已在首屏
  const isPost = page.layout === "post";
  const hasHeadings = /<h[1-6][^>]*\sid=/.test(page.content || "") || !!page.encrypt;
  let context = isPost && hasHeadings ? { label: "Contents" } : null;
  if (helper.is_archive() || helper.is_tag()) {
    context = { kind: "archive", label: "Topics", menuLabel: "Browse topics" };
  }
  let galleryFilterLabel = null;
  if (page.gallery) {
    const chinese = String(helper.language_locale(page)).startsWith("zh");
    const mode = page.galleryMode || "time";
    const ensureSlash = (url) => (url.endsWith("/") ? url : `${url}/`);
    const views = [
      ["time", "/gallery/", chinese ? "照片" : "Photos", "clock"],
      ["topics", "/gallery/albums/", chinese ? "相册" : "Albums", "layout-grid"],
      ["map", "/gallery/map/", chinese ? "地图" : "Map", "map"],
    ].map(([key, path, label, icon]) => ({
      key,
      url: ensureSlash(helper.localized_url_for(path, langKey)),
      label,
      icon,
      current: key === (mode === "map" ? "map" : mode === "topics" ? "topics" : mode === "time" ? "time" : ""),
    }));
    const currentView = views.find((view) => view.current);
    const detail = page.topic || page.location;
    context = {
      kind: "gallery-views",
      label: detail ? (chinese ? detail.title : detail.titleEn) : currentView?.label || (chinese ? "照片" : "Photos"),
      menuLabel: chinese ? "切换视图" : "Switch view",
      views,
    };
    if (mode === "time" || mode === "topic" || mode === "location") {
      galleryFilterLabel = chinese ? "筛选" : "Filter";
    }
  }

  return {
    menu,
    context,
    galleryFilterLabel,
    // 站名字标：首页标题
    brand: config.home?.title || "",
    brandUrl: helper.localized_url_for("/", langKey),
    preferencesTitle: __("preferences.title"),
    searchTitle: __("palette.title"),
    menuTitle: "Menu",
    closeTitle: "Exit",
    isSearchEnabled: !!config.search,
  };
});
