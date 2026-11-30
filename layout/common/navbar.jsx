const { Component, Fragment, cacheComponent } = require("../../include/util/common");
const { Icon } = require("../../include/util/lucide");
const NavigationPicker = require("./navigation_picker");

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
    const { menu, brand, brandUrl, preferencesTitle, searchTitle, menuTitle, closeTitle, isSearchEnabled, context } = this.props;
    const names = Object.keys(menu);
    const picker = context?.kind === "gallery" || context?.kind === "archive";
    const contextTarget = context?.kind === "gallery" ? "gallery-navigation" : context?.kind === "archive" ? "archive-topic-picker" : "article-panel";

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
                  title={picker ? context.menuLabel : `${context.label} (Ctrl+T)`}
                  data-gallery-context={context.kind === "gallery" ? "" : undefined}
                  data-archive-topic-trigger={context.kind === "archive" ? "" : undefined}
                >
                  {picker ? null : <span class="navbar-context__progress">0%</span>}
                  <span class="navbar-context__label" data-default={context.label} data-gallery-context-label={context.kind === "gallery" ? "" : undefined}>
                    {context.label}
                  </span>
                  {context.kind === "gallery" ? <span class="gallery-context-year" data-gallery-filter-value hidden></span> : null}
                </button>
              </Fragment>
            ) : null}
          </div>
          <div class="navbar-actions">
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
        {context?.kind === "gallery" ? (
          <NavigationPicker id="gallery-navigation" className="gallery-navigation" title={context.menuLabel} closeLabel="Close gallery navigation" footer={<><button class="gallery-filter-reset" type="button" data-gallery-reset>Reset</button><a class="gallery-filter-apply" href={context.views[context.active].url} data-gallery-apply>Apply</a></>}>
            <section class="gallery-navigation__view-group">
              <h3 class="gallery-navigation__group-title">View</h3>
              <nav class="gallery-navigation__views" aria-label="Gallery view">
                {context.views.map((view) => <button key={view.key} class="gallery-view" type="button" data-gallery-view={view.key} data-gallery-url={view.url} aria-pressed={view.current ? "true" : "false"}>{view.label}</button>)}
              </nav>
            </section>
            {context.years.length ? <section class="gallery-navigation__years"><h3 class="gallery-navigation__year-title">{context.yearLabel}</h3><nav class="gallery-years navigation-picker__list" aria-label={context.yearLabel}>{["all", ...context.years].map((year) => <button key={year} class="gallery-year navigation-picker__item" type="button" data-gallery-year={year} aria-pressed={year === "all" ? "true" : "false"} disabled>{year === "all" ? context.allLabel : year}</button>)}</nav></section> : null}
            <div class="gallery-filter-tabs" role="tablist" aria-label="Gallery filters">
              <button id="gallery-filter-tab-topics" type="button" role="tab" aria-controls="gallery-filter-topics" aria-selected="true" data-gallery-filter-tab="topics"><span>Topics</span><span class="gallery-navigation__selection" data-gallery-selection="topics" hidden></span></button>
              <button id="gallery-filter-tab-places" type="button" role="tab" aria-controls="gallery-filter-places" aria-selected="false" tabindex="-1" data-gallery-filter-tab="places"><span>Locations</span><span class="gallery-navigation__selection" data-gallery-selection="places" hidden></span></button>
            </div>
            <div class="gallery-navigation__filters">
            <section id="gallery-filter-topics" class="gallery-navigation__group gallery-navigation__group--topics" data-gallery-filter-group="topics" aria-labelledby="gallery-filter-title-topics">
              <header class="gallery-filter-heading"><h3 id="gallery-filter-title-topics" class="gallery-navigation__group-title">Topics</h3><span class="gallery-navigation__selection" data-gallery-selection="topics" hidden></span><button class="navigation-picker__item gallery-filter-all" type="button" data-gallery-topic-filter="all" aria-pressed="true">All</button></header>
              <input type="search" class="gallery-topic-search" data-gallery-topic-search placeholder="Search topics" aria-label="Search topics" />
              <nav class="navigation-picker__list" aria-label="Gallery topics">
                {context.topics.map((topic) => <button key={topic.id} class="navigation-picker__item gallery-navigation__topic" type="button" data-gallery-topic-filter={topic.id} aria-pressed="false">{topic.label}</button>)}
              </nav>
            </section>
            <section id="gallery-filter-places" class="gallery-navigation__group gallery-navigation__group--places" data-gallery-filter-group="places" aria-labelledby="gallery-filter-title-places">
              <header class="gallery-filter-heading"><h3 id="gallery-filter-title-places" class="gallery-navigation__group-title">Locations</h3><span class="gallery-navigation__selection" data-gallery-selection="places" hidden></span><button class="navigation-picker__item gallery-filter-all" type="button" data-gallery-place-filter="all" aria-pressed="true">All</button></header>
              <nav class="navigation-picker__list" aria-label="Gallery locations">
                {context.locations.map((place) => <button key={place.id} class="navigation-picker__item gallery-navigation__topic" type="button" data-gallery-place-filter={place.id} aria-pressed="false">{place.label}</button>)}
              </nav>
            </section>
            </div>
          </NavigationPicker>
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
  if (page.gallery) {
    const active = page.galleryMode === "locations" ? 2 : page.galleryMode === "time" || page.topic || page.location ? 1 : 0;
    const views = [["topics", "/gallery/", "Topics"], ["time", "/gallery/all/", "Time"], ["locations", "/gallery/locations/", "Places"]].map(([key, path, label], index) => ({key, url: helper.localized_url_for(path, langKey), label, current: index === active}));
    const item = page.topic || page.location;
    context = {
      kind: "gallery", active, views,
      label: item ? item.titleEn || item.title : views[active].label,
      menuLabel: "Browse gallery",
      // Use the complete topic catalog even on a single-topic/city page, so
      // combined filters can retain a year with no matches in that selection.
      years: [...new Set([...(page.topics || []).flatMap((topic) => topic.years || []), ...(page.photos || []).map((photo) => photo.date.slice(0, 4))])].sort().reverse(),
      yearLabel: "Year", allLabel: "All",
      topics: (page.topics || []).map((topic) => ({ id: topic.id, label: topic.titleEn || topic.title })),
      locations: (page.locations || []).map((place) => ({ id: place.id, label: place.titleEn || place.title })),
    };
  }

  return {
    menu,
    context,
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
