const { Component, Fragment, cacheComponent } = require("../../include/util/common");
const { Icon } = require("../../include/util/lucide");
const { isChangelogPage } = require("../../include/util/changelog");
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

class Navbar extends Component {
  render() {
    const { menu, brand, brandUrl, preferencesTitle, searchTitle, menuTitle, closeTitle, isSearchEnabled, breadcrumb } = this.props;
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
                class="navbar-brand navbar-menu-toggle text-xs"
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
              <a class="navbar-brand text-xs" href={brandUrl} aria-label={brand}>
                {renderBrand(brand)}
              </a>
            )}
            {breadcrumb ? <NavbarBreadcrumb {...breadcrumb} /> : null}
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
        {/* 栏目页：整屏的一张纸。Exit 与顶栏站名在同一位置；下面是大字栏目名，不编号，
            一律墨色、悬停变灰；外链带一枚斜箭头 */}
        {names.length ? (
          <div class="navbar-menu" id="navbar-menu" popover="auto" role="dialog" tabindex="-1" aria-label={menuTitle}>
            <div class="navbar-menu__bar">
              <button type="button" class="navbar-menu__exit navbar-menu-toggle text-xs" popovertarget="navbar-menu" popovertargetaction="hide" aria-label={closeTitle}>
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
      // Labs has one English-only canonical route, independent of site language.
      const url = /^\/?labs(?:\/|$)/.test(rawValue) ? helper.url_for(rawValue) : helper.localized_url_for(rawValue, langKey);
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
    breadcrumb = {
      kind: "archive",
      target: "archive-topic-picker",
      label: page.tag || "Topics",
      title: "Browse topics",
    };
  }

  if (isChangelogPage(page)) {
    breadcrumb = {
      kind: "changelog",
      target: "changelog-nav-popover",
      label: "Changelog",
      title: "Browse changelog",
    };
  }

  if (page.labs && page.lab) {
    breadcrumb = {
      kind: "labs",
      target: "labs-panel",
      label: page.labsDemos?.find((demo) => demo.slug === page.lab)?.navLabel || page.title || "Labs",
      title: "Browse Labs",
    };
  }

  if (page.gallery) {
    breadcrumb = {
      kind: "gallery",
      target: "gallery-filter-sheet",
      label: "Filter",
      title: "Filter photographs",
    };
  }

  return {
    menu,
    breadcrumb,
    brand: config.home?.title || "",
    brandUrl: helper.localized_url_for("/", langKey),
    preferencesTitle: __("preferences.title"),
    searchTitle: __("palette.title"),
    menuTitle: "Menu",
    closeTitle: "Exit",
    isSearchEnabled: !!config.search,
  };
});
