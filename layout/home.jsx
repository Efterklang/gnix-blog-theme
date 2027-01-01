const { Component, formatMonthDay, isValidDate, parseISO } = require("../include/util/common");
const { Icon } = require("../include/util/lucide");
const { SketchIcon, SketchArrow } = require("./common/sketch");
const { filterByLanguage } = require("../include/util/i18n");
const { isEncrypted } = require("../include/hexo/encrypt");

const LEDGER_YEAR_LIMIT = 5;
const CITY_LIMIT = 5;
const SKETCH_ICON_NAMES = { gallery: "camera", wiki: "book-open", labs: "flask-conical", email: "mail" };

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
    const polaroids = QINGDAO_POLAROIDS.map((source) => {
      const photo = site?.data?.gallery?.photos?.find((item) => item.id === source.id);
      return { ...source, width: photo?.width, height: photo?.height, placeholder: photo?.placeholder };
    });

    const archiveUrl = ensureSlash(helper.localized_url_for(config.archive_generator?.path || "archives", langKey));
    const yearUrl = (year) => `${archiveUrl}?year=${year}`;
    const qingdaoGalleryUrl = ensureSlash(helper.localized_url_for("/gallery/locations/qingdao/", langKey));

    const totalWritingsLabel = `${posts.length} ${posts.length === 1 ? "writing" : "writings"}`;
    const totalCitiesLabel = `${cities.length} ${cities.length === 1 ? "city" : "cities"}`;

    const latestPost = posts[0];
    const yearsLeaf = {
      kind: "years",
      key: "archive-years",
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

    const renderSketchIcon = (id) => <SketchIcon name={SKETCH_ICON_NAMES[id] || "mail"} class="home-sketch__icon" />;

    const renderSketchArrow = (id) => (
      <SketchArrow variant={id} class="home-sketch__arrow" shaftClass="home-sketch__shaft" tipClass="home-sketch__tip" />
    );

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
                    data-gallery-preview={JSON.stringify(polaroids)}
                    aria-haspopup="dialog"
                    aria-controls="fullscreen-preview"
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
                    data-home-preview="home-archives-preview"
                    aria-haspopup="dialog"
                    aria-controls="fullscreen-preview"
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
              <a class="home-recent__head text-xs" href={archiveUrl} aria-label="Recent — all writings">
                <span class="home-recent__label">Recent</span>
                <span class="home-recent__all" aria-hidden="true" title="All writings">
                  <Icon name="arrow-up-right" size={14} />
                </span>
              </a>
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

        {/* The shared overlay receives these server-rendered archive links on demand. */}
        <template id="home-archives-preview">
          <div class="fullscreen-preview__deck home-archive-preview">
            {archiveLeaves.map((leaf) => (
              <section key={leaf.key} class="fullscreen-preview__item home-archive-preview__group" aria-label={leaf.kind === "years" ? "Years" : "Places"}>
                <header class="home-archive-preview__head">
                  <h2 class="home-archive-preview__title text-xl">{leaf.kind === "years" ? "Years" : "Places"}</h2>
                  <span class="home-archive-preview__meta text-xs">{leaf.meta}</span>
                </header>
                <ul class="home-archive-preview__list">
                  {leaf.rows.map((row) => (
                    <li key={row.key}>
                      <a class="home-archive-preview__row" href={row.url} aria-label={`${row.label}: ${row.count} ${row.count === 1 ? "writing" : "writings"}`}>
                        <span class="home-archive-preview__label text-base">{row.label}</span>
                        <span class="home-archive-preview__count text-xs">{row.count}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <a class="fullscreen-preview__more text-sm" href={archiveUrl}>All writings</a>
        </template>
      </main>
    );
  }
};
