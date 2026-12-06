const { Component } = require("../include/util/common");
const { Icon } = require("../include/util/lucide");
const { filterByLanguage } = require("../include/util/i18n");
const { isEncrypted } = require("../include/hexo/encrypt");

const EMPTY_IMAGE = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
const TOP_TOPIC_LIMIT = 4;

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

function getTopTopics(siteTags, { page, config, helper }) {
  const langKey = helper.language_key(page);
  return collectItems(siteTags)
    .map((tag) => {
      if (!tag?.length) return null;
      const collection = helper.is_i18n_enabled() ? filterByLanguage(tag.posts, langKey, config || {}) : tag.posts;
      const count = collectItems(collection).filter((post) => !isEncrypted(post)).length;
      if (!count) return null;
      return {
        name: tag.name,
        count,
        url: helper.localized_tag_url(tag, langKey),
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.count - a.count || String(a.name).localeCompare(String(b.name)))
    .slice(0, TOP_TOPIC_LIMIT);
}

function getQingdaoPolaroids(site) {
  const galleryPhotos = site?.data?.gallery?.photos;
  const byId = new Map(Array.isArray(galleryPhotos) ? galleryPhotos.map((photo) => [photo.id, photo]) : []);
  return QINGDAO_POLAROIDS.map((item) => {
    const match = byId.get(item.id);
    return {
      ...item,
      placeholder: match?.placeholder || "",
    };
  });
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

    const posts = getLanguagePosts(site?.posts, { page, config, helper }).filter((post) => !isEncrypted(post));
    const yearCounts = new Map();
    for (const post of posts) {
      const year = post.date.year();
      yearCounts.set(year, (yearCounts.get(year) || 0) + 1);
    }
    const years = [...yearCounts].map(([year, count]) => ({ year, count })).sort((a, b) => b.year - a.year);
    const topics = getTopTopics(site?.tags, { page, config, helper });
    const polaroids = getQingdaoPolaroids(site);

    const archiveUrl = ensureSlash(helper.localized_url_for(config.archive_generator?.path || "archives", langKey));
    const yearUrl = (year) => `${archiveUrl}?year=${year}`;
    const qingdaoGalleryUrl = ensureSlash(helper.localized_url_for("/gallery/locations/qingdao/", langKey));

    const yearSpan =
      years.length > 1
        ? `’${String(years[years.length - 1].year).slice(-2)}–’${String(years[0].year).slice(-2)}`
        : years.length === 1
          ? `’${String(years[0].year).slice(-2)}`
          : "";
    const totalWritingsLabel = `${posts.length} ${posts.length === 1 ? "writing" : "writings"}`;

    const email = "gjx@linux.do";
    const title = config.home?.title || "GnixAij Oag";

    const linkGroups = [
      {
        label: "Site pages",
        links: [
          ["Gallery", "gallery/", "internal"],
          ["Changelog", "change", "internal"],
          ["Colophon", "colophon", "internal"],
        ],
      },
      {
        label: "Contact and external sites",
        links: [
          ["Email", `mailto:${email}`, "email"],
          ["Wiki", "https://wiki.vluv.space", "external"],
          ["Travellings", "https://www.travellings.cn/go", "external"],
        ],
      },
    ];

    let order = 0;
    return (
      <main class="home-page">
        <section class="home-hero">
          {/* 身份与简介各成一栏，与归档页共用同一套黄金比例列轨。 */}
          <div class="home-hero__top">
            <div class="home-hero__brand" style={`--i:${order++}`}>
              <h1 class="home-hero__title">{title}</h1>
              <p class="home-hero__pronunciation">/nɪkˈsaɪdʒ oʊɡ/</p>
            </div>

            <div class="home-hero__about" style={`--i:${order++}`}>
              <div class="home-hero__lead">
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
                    data-home-popover="home-archives-postcard"
                    data-home-placement="bottom"
                    aria-haspopup="dialog"
                    aria-controls="home-archives-postcard"
                    aria-expanded="false"
                  >
                    archives
                  </a>{" "}
                  my essays and technical notes.
                </p>
              </div>
            </div>
          </div>

          {/* 桌面左右两组；手机依次显示两组通栏列表。 */}
          <div class="home-hero__mid" id="home-links" style={`--i:${order++}`}>
            {linkGroups.map((group) => (
              <nav key={group.label} class="home-hero__link-group" aria-label={group.label}>
                <ul class="home-hero__links">
                  {group.links.map(([label, href, kind]) => (
                    <li key={label} class="home-hero__link-item">
                      <a class="home-hero__link" title={kind === "email" ? email : null} {...linkAttrs(href, helper, langKey)}>
                        <span class="home-hero__link-text">{label}</span>
                        <span class={`home-hero__link-mark home-hero__link-mark--${kind}`} aria-hidden="true">
                          {kind === "email" ? "@" : kind === "external" ? "↗" : "→"}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </section>

        {/* Archives 明信片：桌面悬停以双栏明信片展示年份与主题；触屏点击打开极简选择窗口。 */}
        <div
          id="home-archives-postcard"
          class="home-postcard"
          popover="manual"
          role="dialog"
          aria-label="Archive collections"
          data-home-card="archives"
        >
          <header class="home-postcard__sheet-head">
            <span class="home-postcard__sheet-title">Archive</span>
            <button type="button" class="home-sheet-close" data-home-close aria-label="Close">
              <Icon name="x" size={18} />
            </button>
          </header>

          <div class="home-postcard__grid">
            <div class="home-postcard__left">
              <a class="home-postcard__all" href={archiveUrl}>
                <span class="home-postcard__all-copy">
                  <span class="home-postcard__all-title home-postcard__all-title--desktop">Archive</span>
                  <span class="home-postcard__all-title home-postcard__all-title--mobile">All writings</span>
                  <span class="home-postcard__all-sub">{totalWritingsLabel}</span>
                </span>
                <span class="home-postcard__all-end">
                  <span class="home-postcard__all-total">{posts.length}</span>
                  <span class="home-postcard__arrow" aria-hidden="true">
                    ↗
                  </span>
                </span>
              </a>

              {years.length ? (
                <ul class="home-postcard__years" aria-label="Years">
                  {years.map(({ year, count }) => (
                    <li key={year}>
                      <a class="home-postcard__row" href={yearUrl(year)}>
                        <span class="home-postcard__year">{year}</span>
                        <span class="home-postcard__row-end">
                          <span class="home-postcard__count">{count}</span>
                          <span class="home-postcard__row-arrow" aria-hidden="true">
                            ↗
                          </span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <div class="home-postcard__right">
              <div class="home-postcard__postal" aria-hidden="true">
                <div class="home-postcard__stamp">
                  <span class="home-postcard__stamp-mark">GA.O</span>
                  {yearSpan ? <span class="home-postcard__stamp-span">{yearSpan}</span> : null}
                </div>
              </div>

              {topics.length ? (
                <ul class="home-postcard__topics" aria-label="Topics">
                  {topics.map((topic) => (
                    <li key={topic.url}>
                      <a class="home-postcard__topic" href={topic.url}>
                        <span class="home-postcard__topic-name">{topic.name}</span>
                        <span class="home-postcard__count">{topic.count}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        </div>

        {/* Qingdao 拍立得：桌面悬停扇形展开三张青岛照片；触屏点击打开照片预览选择窗口。 */}
        <div
          id="home-qingdao-polaroids"
          class="home-polaroids"
          popover="manual"
          role="dialog"
          aria-label="Qingdao photographs"
          data-home-card="qingdao"
        >
          <header class="home-polaroids__sheet-head">
            <div class="home-postcard__sheet-title">
              <span>Qingdao</span>
              <span class="home-postcard__sheet-meta">Shandong</span>
            </div>
            <button type="button" class="home-sheet-close" data-home-close aria-label="Close">
              <Icon name="x" size={18} />
            </button>
          </header>

          <div class="home-polaroids__deck">
            {polaroids.map((photo, index) => (
              <a
                key={photo.id}
                class="home-polaroid"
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
                  <span class="home-polaroid__title">{photo.title}</span>
                  <span class="home-polaroid__date">{photo.date}</span>
                </span>
              </a>
            ))}
          </div>

          <a class="home-polaroids__more" href={qingdaoGalleryUrl}>
            <span>Qingdao in Gallery</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </main>
    );
  }
};
