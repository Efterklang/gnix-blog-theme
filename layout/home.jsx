const { Component, formatMonthDay, isValidDate, parseISO } = require("../include/util/common");
const { Icon } = require("../include/util/lucide");
const { filterByLanguage } = require("../include/util/i18n");
const { isEncrypted } = require("../include/hexo/encrypt");

const EMPTY_IMAGE = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
const LEDGER_YEAR_LIMIT = 5;
const CITY_LIMIT = 5;

const CITY_LABELS = {
  上海: "Shanghai",
  shanghai: "Shanghai",
  苏州: "Suzhou",
  suzhou: "Suzhou",
  青岛: "Qingdao",
  qingdao: "Qingdao",
  成都: "Chengdu",
  chengdu: "Chengdu",
  安顺: "Anshun",
  anshun: "Anshun",
};

const QINGDAO_POLAROIDS = [
  {
    id: "车站_1785",
    src: "https://memories.vluv.space/photos/%E9%BB%84%E5%B2%9B/%E8%BD%A6%E7%AB%99.heic?fmt=webp&w=640",
    title: "Coast Station",
    date: "February, 2026",
  },
  {
    id: "车道",
    src: "https://memories.vluv.space/photos/%E9%BB%84%E5%B2%9B/%E8%BD%A6%E9%81%93.heic?fmt=webp&w=640",
    title: "Seaside Path, Qingdao",
    date: "February, 2026",
  },
  {
    id: "海鸥_5a24",
    src: "https://memories.vluv.space/photos/%E9%BB%84%E5%B2%9B/%E6%B5%B7%E9%B8%A5.heic?fmt=webp&w=640",
    title: "Winter Gulls",
    date: "February, 2026",
  },
];

function ensureSlash(url) {
  return String(url).endsWith("/") ? String(url) : `${url}/`;
}

function collectItems(collection) {
  const items = [];
  if (collection?.each) {
    collection.each((item) => items.push(item));
  } else if (typeof collection?.toArray === "function") {
    items.push(...collection.toArray());
  } else if (Array.isArray(collection)) {
    items.push(...collection);
  }
  return items;
}

function getLanguagePosts(sitePosts, { page, config, helper }) {
  const langKey = helper.language_key(page);
  const collection = helper.is_i18n_enabled() ? filterByLanguage(sitePosts, langKey, config || {}) : sitePosts;
  return collectItems(collection);
}

function formatRecentDate(postDate, helper, refYear) {
  const xml = helper.date_xml(postDate);
  const parsed = parseISO(xml);
  if (!isValidDate(parsed)) return { label: helper.date(postDate), xml };
  const label = postDate.year() === refYear ? formatMonthDay(parsed) : `${formatMonthDay(parsed)}, ${postDate.year()}`;
  return { label, xml };
}

function getCityTopics(siteTags, { page, config, helper }) {
  const langKey = helper.language_key(page);
  return collectItems(siteTags)
    .map((tag) => {
      if (!tag?.length) return null;
      const label = CITY_LABELS[String(tag.name).trim().toLowerCase()];
      if (!label) return null;
      const collection = helper.is_i18n_enabled() ? filterByLanguage(tag.posts, langKey, config || {}) : tag.posts;
      const count = collectItems(collection).filter((post) => !isEncrypted(post)).length;
      if (!count) return null;
      return {
        name: label,
        count,
        url: helper.localized_tag_url(tag, langKey),
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, CITY_LIMIT);
}

function getQingdaoPolaroids() {
  return QINGDAO_POLAROIDS.map((item) => ({ ...item, placeholder: "" }));
}

function linkAttrs(href, helper, langKey) {
  const target = String(href);
  const attrs = { href: /^(?:mailto|tel):/i.test(target) ? target : helper.localized_url_for(target, langKey) };
  if (/^(?:https?:)?\/\//i.test(target)) {
    attrs.target = "_blank";
    attrs.rel = "noopener noreferrer";
  }
  return attrs;
}

module.exports = class extends Component {
  render() {
    const { config, page, site, helper } = this.props;
    const langKey = helper.language_key(page);

    const posts = getLanguagePosts(site?.posts, { page, config, helper })
      .filter((post) => !isEncrypted(post))
      .sort((a, b) => b.date.valueOf() - a.date.valueOf());
    const yearCounts = new Map();
    for (const post of posts) {
      const year = post.date.year();
      yearCounts.set(year, (yearCounts.get(year) || 0) + 1);
    }
    const years = [...yearCounts].map(([year, count]) => ({ year, count })).sort((a, b) => b.year - a.year);
    const cities = getCityTopics(site?.tags, { page, config, helper });
    const polaroids = getQingdaoPolaroids();

    const archiveUrl = ensureSlash(helper.localized_url_for(config.archive_generator?.path || "archives", langKey));
    const yearUrl = (year) => `${archiveUrl}?year=${year}`;
    const qingdaoGalleryUrl = ensureSlash(helper.localized_url_for("/gallery/locations/qingdao/", langKey));

    const totalWritingsLabel = `${posts.length} ${posts.length === 1 ? "writing" : "writings"}`;
    const totalCitiesLabel = `${cities.length} ${cities.length === 1 ? "city" : "cities"}`;

    const latestPost = posts[0];
    const yearsLeaf = {
      kind: "years",
      key: "archive-years",
      url: archiveUrl,
      meta: totalWritingsLabel,
      rows: years.slice(0, LEDGER_YEAR_LIMIT).map(({ year, count }) => ({
        key: String(year),
        label: String(year),
        count,
        url: yearUrl(year),
      })),
    };
    const placesLeaf = cities.length
      ? {
          kind: "places",
          key: "archive-places",
          meta: totalCitiesLabel,
          rows: cities.map((city) => ({
            key: city.url,
            label: city.name,
            count: city.count,
            url: city.url,
          })),
        }
      : null;
    const archiveLeaves = [yearsLeaf, placesLeaf].filter(Boolean);

    const email = "gjx@linux.do";
    const title = config.home?.title || "GnixAij Oag";
    const photoCount = site?.data?.gallery?.photos?.length || 0;
    const recentLimit = Number.isInteger(config.home?.recent) ? config.home.recent : 5;
    const latestYear = latestPost ? latestPost.date.year() : new Date().getFullYear();
    const recentPosts = recentLimit > 0
      ? posts.slice(0, recentLimit).map((post) => {
          const date = formatRecentDate(post.date, helper, latestYear);
          return {
            key: post.path,
            title: post.title,
            url: helper.url_for(post.link || post.path),
            date: date.label,
            dateXml: date.xml,
          };
        })
      : [];

    const identityLinks = [
      {
        id: "gallery",
        label: "Gallery",
        href: "gallery/",
        title: photoCount ? `Gallery (${photoCount} photos)` : "Gallery",
      },
      {
        id: "wiki",
        label: "Wiki",
        href: "https://wiki.vluv.space",
        title: "wiki.vluv.space",
      },
      {
        id: "email",
        label: "Email",
        href: `mailto:${email}`,
        title: email,
      },
      {
        id: "labs",
        label: "Labs",
        href: "/labs/",
      },
    ];

    const renderSketchIcon = (id) => {
      if (id === "gallery") {
        return (
          <svg class="home-sketch__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3.6 9.3C3.5 7.9 4.5 7.2 6.1 7.2l1.8-.1c.7-1.6 1.4-2.2 2.8-2.2h2.8c1.3 0 2 .7 2.5 2.2l2 .1c1.6.1 2.4.9 2.3 2.4l-.1 7.4c0 1.5-.9 2.2-2.4 2.2l-11.8-.1c-1.6 0-2.4-.8-2.4-2.3Z" />
            <path d="M12.1 10.1c2-.1 3.2 1.3 3.1 3.2-.1 1.9-1.4 3-3.3 2.9-1.8-.1-3-1.4-2.9-3.3.1-1.7 1.4-2.7 3.1-2.8Z" />
            <path d="M17.4 10.1h.1" />
          </svg>
        );
      }
      if (id === "wiki") {
        return (
          <svg class="home-sketch__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 6.8C9.8 5.3 6.5 5.1 3.6 6.1l.1 11.6c2.9-1 6.1-.7 8.3.7 2.2-1.4 5.4-1.7 8.3-.7l.1-11.6c-2.8-1-6.2-.8-8.4.7Z" />
            <path d="M12 6.8v11.6" />
            <path d="M14.6 9.9c1.2-.2 2.3-.1 3.3.1M14.6 12.9c1.1-.1 2.2 0 3.1.2" />
          </svg>
        );
      }
      if (id === "labs") {
        return (
          <svg class="home-sketch__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M9 3.6h6.1M10 3.7l.1 5.4-5.3 8.1c-.8 1.3-.2 2.3 1.3 2.3l11.8-.1c1.5 0 2-1.1 1.2-2.4l-5.2-7.8V3.7" />
            <path d="M7.3 13.5c1.8-.6 3.2.6 4.9.4 1.4-.1 2.4-.7 4.4-.2M10.2 16.8h.1M14.3 16.3h.1" />
          </svg>
        );
      }
      return (
        <svg class="home-sketch__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3.5 6.7c0-.9.8-1.4 2-1.4l13.2.1c1.2 0 1.9.6 1.8 1.7l-.1 10.1c0 1-.8 1.6-2 1.6l-13-.1c-1.2 0-1.9-.7-1.9-1.8Z" />
          <path d="M4.2 6.5c3.2 2.7 5.9 5 7.9 6.2 2.1-1.4 4.8-3.7 7.8-6.3" />
        </svg>
      );
    };

    const renderSketchArrow = (id) => {
      if (id === "gallery") {
        return (
          <svg class="home-sketch__arrow" viewBox="0 0 42 36" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path class="home-sketch__shaft" pathLength="1" d="M26 33C17 28 11 20 13 6" />
            <path class="home-sketch__tip" pathLength="1" d="M8.5 11.5L13 5.5L18 11" />
          </svg>
        );
      }
      if (id === "wiki") {
        return (
          <svg class="home-sketch__arrow" viewBox="0 0 46 36" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path class="home-sketch__shaft" pathLength="1" d="M6 33C14 22 23 13 37 8" />
            <path class="home-sketch__tip" pathLength="1" d="M30.5 6L37.5 7.8L33.5 13.8" />
          </svg>
        );
      }
      if (id === "labs") {
        return (
          <svg class="home-sketch__arrow" viewBox="0 0 90 36" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path class="home-sketch__shaft" pathLength="1" d="M3 33C20 23 40 13 78 7" />
            <path class="home-sketch__tip" pathLength="1" d="M71.5 4.5L78.5 7L74 13" />
          </svg>
        );
      }
      return (
        <svg class="home-sketch__arrow" viewBox="0 0 54 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path class="home-sketch__shaft" pathLength="1" d="M3 14C16 7 32 19 47 11" />
          <path class="home-sketch__tip" pathLength="1" d="M41.5 7.5L48 10.8L43.5 16.5" />
        </svg>
      );
    };

    const secondaryLinks = [
      ["Changelog", "change", "internal"],
      ["Colophon", "colophon", "internal"],
      ["Travellings", "https://www.travellings.cn/go", "external"],
    ];

    let order = 0;
    return (
      <main class="home-page">
        <section class="home-hero">
          <div class="home-hero__top">
            <div class="home-hero__brand" style={`--i:${order++}`}>
              <h1 class="home-hero__title text-3xl">
                <button
                  type="button"
                  class="home-brand-trigger"
                  data-home-brand-toggle
                  aria-expanded="false"
                  aria-controls="home-identity-tray"
                >
                  <span class="home-brand-trigger__text">{title}</span>
                </button>
              </h1>

              <nav id="home-identity-tray" class="home-sketch" data-open="false" aria-label="Gallery, Wiki, Email and Labs" aria-hidden="true" inert>
                {identityLinks.map((item, index) => (
                  <div key={item.id} class={`home-sketch__node home-sketch__node--${item.id}`} style={`--slot:${index}`}>
                    {renderSketchArrow(item.id)}
                    <a class="home-sketch__link" title={item.title || null} {...(item.id === "labs" ? { href: helper.url_for(item.href) } : linkAttrs(item.href, helper, langKey))}>
                      {renderSketchIcon(item.id)}
                      <span class="home-sketch__label text-lg">{item.label}</span>
                    </a>
                  </div>
                ))}
              </nav>
            </div>

            <div class="home-hero__about" style={`--i:${order++}`}>
              <div class="home-hero__lead text-base">
                <p class="home-hero__intro">
                  I was born in{" "}
                  <a
                    class="home-trigger home-trigger--qingdao"
                    href={qingdaoGalleryUrl}
                    data-home-popover="home-qingdao-polaroids"
                    data-home-placement="top"
                    aria-haspopup="dialog"
                    aria-controls="home-qingdao-polaroids"
                    aria-expanded="false"
                  >
                    Qingdao
                  </a>
                  , Shandong, in 2004.
                </p>
                <p class="home-hero__intro home-hero__intro--muted">
                  This space{" "}
                  <a
                    class="home-trigger home-trigger--archives"
                    href={archiveUrl}
                    data-home-popover="home-archives-leaves"
                    data-home-placement="bottom"
                    aria-haspopup="dialog"
                    aria-controls="home-archives-leaves"
                    aria-expanded="false"
                  >
                    archives
                  </a>{" "}
                  my essays and technical notes.
                </p>
              </div>
            </div>
          </div>

          {recentPosts.length ? (
            <section class="home-recent" aria-label="Recent writings" style={`--i:${order++}`}>
              <header class="home-recent__head text-xs">
                <span class="home-recent__label">Recent</span>
                <a class="home-recent__all" href={archiveUrl} aria-label="All writings" title="All writings">
                  <Icon name="arrow-up-right" size={14} />
                </a>
              </header>
              <ol class="home-recent__list">
                {recentPosts.map((post) => (
                  <li key={post.key} class="home-recent__item">
                    <a class="home-recent__row" href={post.url}>
                      <span class="home-recent__title text-base">{post.title}</span>
                      <time class="home-recent__date text-xs" dateTime={post.dateXml || null}>
                        {post.date}
                      </time>
                    </a>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <nav class="home-hero__mid" id="home-links" aria-label="Site links" style={`--i:${order++}`}>
            <ul class="home-hero__links">
              {secondaryLinks.map(([label, href, kind]) => (
                <li key={label} class="home-hero__link-item">
                  <a class="home-hero__link" {...linkAttrs(href, helper, langKey)}>
                    <span class="home-hero__link-text text-sm">{label}</span>
                    {kind === "external" ? (
                      <span class="home-hero__link-mark home-hero__link-mark--external text-xs" aria-hidden="true">
                        ↗
                      </span>
                    ) : null}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </section>

        {/* Archives 书笺：桌面悬停扇形展开年份索引与去过的城市两张卡片；触屏点击打开横向预览窗。 */}
        <div
          id="home-archives-leaves"
          class="home-fan home-leaves"
          popover="manual"
          role="dialog"
          aria-label="Archive collections"
          data-home-card="archives"
        >
          <header class="home-fan__sheet-head">
            <div class="home-fan__sheet-title text-base">
              <span>Archive</span>
              <span class="home-fan__sheet-meta text-xs">{totalWritingsLabel}</span>
            </div>
            <button type="button" class="home-sheet-close" data-home-close aria-label="Close">
              <Icon name="x" size={18} />
            </button>
          </header>

          <div class="home-fan__deck">
            {archiveLeaves.map((leaf, index) => (
              <section
                key={leaf.key}
                class="home-fan__card home-leaf home-leaf--ledger"
                style={`--slot:${index}`}
                aria-label={leaf.kind === "years" ? "Years" : "Places"}
              >
                <div class="home-leaf__head text-xs">
                  <span class="home-leaf__date">{leaf.meta}</span>
                </div>
                {leaf.kind === "years" ? (
                  <a class="home-leaf__title home-leaf__title--link text-xl" href={leaf.url}>
                    <span>Archive</span>
                    <span class="home-leaf__arrow text-xs" aria-hidden="true">
                      ↗
                    </span>
                  </a>
                ) : (
                  <span class="home-leaf__title text-xl">Places</span>
                )}
                <div class="home-leaf__body home-leaf__body--ledger">
                  <ul class="home-leaf__ledger">
                    {leaf.rows.map((row) => (
                      <li key={row.key}>
                        <a class="home-leaf__ledger-row" href={row.url}>
                          <span class="home-leaf__ledger-label text-base">{row.label}</span>
                          <span class="home-leaf__ledger-count text-xs">{row.count}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            ))}
          </div>

          <a class="home-fan__more text-sm" href={archiveUrl}>
            <span>All writings</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>

        {/* Qingdao 拍立得：桌面悬停扇形展开三张青岛照片；触屏点击打开照片预览选择窗口。 */}
        <div
          id="home-qingdao-polaroids"
          class="home-fan home-polaroids"
          popover="manual"
          role="dialog"
          aria-label="Qingdao photographs"
          data-home-card="qingdao"
        >
          <header class="home-fan__sheet-head">
            <div class="home-fan__sheet-title text-base">
              <span>Qingdao</span>
              <span class="home-fan__sheet-meta text-xs">Shandong</span>
            </div>
            <button type="button" class="home-sheet-close" data-home-close aria-label="Close">
              <Icon name="x" size={18} />
            </button>
          </header>

          <div class="home-fan__deck">
            {polaroids.map((photo, index) => (
              <a
                key={photo.id}
                class="home-fan__card home-polaroid"
                href={qingdaoGalleryUrl}
                style={`--slot:${index}`}
                aria-label={`${photo.title} · ${photo.date}`}
              >
                <span
                  class="home-polaroid__frame"
                  style={photo.placeholder ? `background-image:url('${photo.placeholder}')` : undefined}
                >
                  <img
                    class="home-polaroid__img"
                    src={EMPTY_IMAGE}
                    data-src={photo.src}
                    alt={photo.title}
                    decoding="async"
                  />
                </span>
                <span class="home-polaroid__caption">
                  <span class="home-polaroid__title text-base">{photo.title}</span>
                  <span class="home-polaroid__date text-xs">{photo.date}</span>
                </span>
              </a>
            ))}
          </div>

          <a class="home-fan__more text-sm" href={qingdaoGalleryUrl}>
            <span>Qingdao in Gallery</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </main>
    );
  }
};
