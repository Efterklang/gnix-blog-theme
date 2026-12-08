const { Component, formatMonthDay, isValidDate, parseISO } = require("../include/util/common");
const { Icon } = require("../include/util/lucide");
const { filterByLanguage } = require("../include/util/i18n");
const { isEncrypted } = require("../include/hexo/encrypt");
const { stripHTML, unescapeHTML } = require("hexo-util");

const EMPTY_IMAGE = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
const LEDGER_YEAR_LIMIT = 5;
const CITY_LIMIT = 5;
const CJK_RE = /\p{Script=Han}/gu;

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

function estimateReadMinutes(content) {
  if (typeof content !== "string" || !content) return 0;
  const stripped = content.replace(/<\/?[a-z][^>]*>/gi, "").trim();
  if (!stripped) return 0;
  const cjkCount = stripped.match(CJK_RE)?.length || 0;
  const wordCount = stripped.replace(CJK_RE, " ").match(/[^\s]+/g)?.length || 0;
  const minutes = cjkCount / 350 + wordCount / 200;
  return minutes > 0 ? Math.max(1, Math.ceil(minutes)) : 0;
}

function extractLeafExcerpt(post) {
  const raw = post.excerpt || post.content || "";
  if (!raw) return "";
  const plain = unescapeHTML(stripHTML(String(raw).replace(/<\/(?:p|li|div|h[1-6]|blockquote)>|<br\s*\/?>/gi, " ")))
    .replace(/\s+/g, " ")
    .trim();
  const chars = Array.from(plain);
  return chars.length > 140 ? `${chars.slice(0, 140).join("")}…` : plain;
}

function formatLeafDate(postDate, helper) {
  const parsed = parseISO(helper.date_xml(postDate));
  if (isValidDate(parsed)) return `${formatMonthDay(parsed)}, ${postDate.year()}`;
  return helper.date(postDate);
}

function getFirstTag(post) {
  const tags = collectItems(post?.tags).filter((tag) => tag?.name);
  return tags[0]?.name || "";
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
    const latestLeaf = latestPost
      ? (() => {
          const readMinutes = estimateReadMinutes(latestPost._content || latestPost.content);
          return {
            kind: "post",
            key: latestPost.path,
            url: helper.url_for(latestPost.link || latestPost.path),
            title: latestPost.title,
            date: formatLeafDate(latestPost.date, helper),
            tag: getFirstTag(latestPost),
            excerpt: extractLeafExcerpt(latestPost),
            foot: readMinutes ? `${readMinutes} min` : String(latestPost.date.year()),
          };
        })()
      : null;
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
    const archiveLeaves = [latestLeaf, yearsLeaf, placesLeaf].filter(Boolean);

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

        {/* Archives 书笺：桌面悬停扇形展开最新文章、年份索引与去过的城市三张卡片；触屏点击打开横向预览窗。 */}
        <div
          id="home-archives-leaves"
          class="home-fan home-leaves"
          popover="manual"
          role="dialog"
          aria-label="Archive collections"
          data-home-card="archives"
        >
          <header class="home-fan__sheet-head">
            <div class="home-fan__sheet-title">
              <span>Archive</span>
              <span class="home-fan__sheet-meta">{totalWritingsLabel}</span>
            </div>
            <button type="button" class="home-sheet-close" data-home-close aria-label="Close">
              <Icon name="x" size={18} />
            </button>
          </header>

          <div class="home-fan__deck">
            {archiveLeaves.map((leaf, index) =>
              leaf.kind === "post" ? (
                <a
                  key={leaf.key}
                  class="home-fan__card home-leaf"
                  href={leaf.url}
                  style={`--slot:${index}`}
                  aria-label={`${leaf.title} · ${leaf.date}`}
                >
                  <span class="home-leaf__head">
                    <span class="home-leaf__date">{leaf.date}</span>
                    {leaf.tag ? <span class="home-leaf__tag">{leaf.tag}</span> : null}
                  </span>
                  <span class="home-leaf__title">{leaf.title}</span>
                  <span class="home-leaf__body">
                    {leaf.excerpt ? <span class="home-leaf__excerpt">{leaf.excerpt}</span> : null}
                  </span>
                  <span class="home-leaf__foot">
                    <span>{leaf.foot}</span>
                    <span class="home-leaf__arrow" aria-hidden="true">
                      ↗
                    </span>
                  </span>
                </a>
              ) : (
                <section
                  key={leaf.key}
                  class="home-fan__card home-leaf home-leaf--ledger"
                  style={`--slot:${index}`}
                  aria-label={leaf.kind === "years" ? "Years" : "Places"}
                >
                  <div class="home-leaf__head">
                    <span class="home-leaf__date">{leaf.meta}</span>
                  </div>
                  {leaf.kind === "years" ? (
                    <a class="home-leaf__title home-leaf__title--link" href={leaf.url}>
                      <span>Archive</span>
                      <span class="home-leaf__arrow" aria-hidden="true">
                        ↗
                      </span>
                    </a>
                  ) : (
                    <span class="home-leaf__title">Places</span>
                  )}
                  <div class="home-leaf__body home-leaf__body--ledger">
                    <ul class="home-leaf__ledger">
                      {leaf.rows.map((row) => (
                        <li key={row.key}>
                          <a class="home-leaf__ledger-row" href={row.url}>
                            <span class="home-leaf__ledger-label">{row.label}</span>
                            <span class="home-leaf__ledger-count">{row.count}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              ),
            )}
          </div>

          <a class="home-fan__more" href={archiveUrl}>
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
            <div class="home-fan__sheet-title">
              <span>Qingdao</span>
              <span class="home-fan__sheet-meta">Shandong</span>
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
                  <span class="home-polaroid__title">{photo.title}</span>
                  <span class="home-polaroid__date">{photo.date}</span>
                </span>
              </a>
            ))}
          </div>

          <a class="home-fan__more" href={qingdaoGalleryUrl}>
            <span>Qingdao in Gallery</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </main>
    );
  }
};
