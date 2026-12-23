const { renderToStaticMarkup } = require("inferno-server");
const { Component, isValidDate, parseISO, formatMonthDay } = require("../include/util/common");
const { escapeHTML } = require("../include/util/text");
const ArticleMedia = require("./common/article_media");
const { Icon } = require("../include/util/lucide");
const { filterByLanguage, getDefaultLanguageKey } = require("../include/util/i18n");
const { isEncrypted } = require("../include/hexo/encrypt");
const { withImageParams } = require("../include/util/image");
const { getPostAlbums } = require("../include/util/gallery");

const COMMON_TOPIC_LIMIT = 12;
// 城市标签：中文名与拼音都认，大小写不敏感；新城市直接往这里加
const CITY_NAMES = ["上海", "苏州", "青岛", "成都", "安顺", "shanghai", "suzhou", "qingdao", "chengdu", "anshun"];
const isCityTag = (name) => CITY_NAMES.includes(String(name).trim().toLowerCase());
const CJK_RE = /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]/g;
const ARCHIVE_TITLE = "Archive";

function collectPosts(collection) {
  const posts = [];
  if (collection?.each) {
    collection.each((post) => posts.push(post));
  } else if (Array.isArray(collection)) {
    posts.push(...collection);
  }
  return posts;
}

function collectTags(collection) {
  const tags = [];
  if (collection?.each) {
    collection.each((tag) => tags.push(tag));
  } else if (typeof collection?.toArray === "function") {
    tags.push(...collection.toArray());
  } else if (Array.isArray(collection)) {
    tags.push(...collection);
  }
  return tags;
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

function getSeason(month) {
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  if (month >= 9 && month <= 11) return "autumn";
  return "winter";
}

function getSeasonSpan(date) {
  const year = date.year();
  const month = date.month() + 1;
  const season = getSeason(month);
  if (season !== "winter") return { season, startYear: year, endYear: year };
  const startYear = month === 12 ? year : year - 1;
  return { season, startYear, endYear: startYear + 1 };
}

function getSeasonName({ season }) {
  return season;
}

function getSeasonYearLabel({ startYear, endYear }) {
  const yy = (value) => String(value % 100).padStart(2, "0");
  const range = startYear === endYear ? yy(startYear) : `${yy(startYear)}/${yy(endYear)}`;
  return `’${range}`;
}

function getSectionId({ season, startYear }) {
  return `archive-${season.toLowerCase()}-${startYear}`;
}

function groupPostsBySeason(posts) {
  return posts.reduce((groups, post) => {
    const span = getSeasonSpan(post.date);
    const lastGroup = groups[groups.length - 1];

    if (lastGroup && lastGroup.season === span.season && lastGroup.startYear === span.startYear) {
      lastGroup.posts.push(post);
    } else {
      groups.push({ ...span, posts: [post] });
    }

    return groups;
  }, []);
}

const siteArchiveCache = new WeakMap();

function getSiteArchiveStats(site, langKey, config, helper) {
  if (!site) return null;
  let perLang = siteArchiveCache.get(site);
  if (!perLang) {
    perLang = new Map();
    siteArchiveCache.set(site, perLang);
  }
  const cacheKey = langKey || "";
  if (perLang.has(cacheKey)) return perLang.get(cacheKey);

  const i18nEnabled = helper.is_i18n_enabled();
  const sitePosts = collectPosts(i18nEnabled ? filterByLanguage(site.posts, langKey, config || {}) : site.posts);
  const publicPostCount = sitePosts.filter((post) => !isEncrypted(post)).length;

  const baseTopicTags = collectTags(site.tags)
    .map((tag) => {
      if (!tag?.length) return null;
      const posts = i18nEnabled ? filterByLanguage(tag.posts, langKey, config || {}) : tag.posts;
      const count = posts?.length || 0;
      if (!count) return null;
      return {
        name: tag.name,
        count,
        url: helper.localized_tag_url(tag, langKey),
      };
    })
    .filter(Boolean)
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));

  let sharedGarden = perLang.get("__garden__");
  if (!sharedGarden) {
    const gardenPosts = collectPosts(i18nEnabled ? filterByLanguage(site.posts, getDefaultLanguageKey(config), config || {}) : site.posts)
      .filter((post) => isEncrypted(post))
      .sort((a, b) => b.date.valueOf() - a.date.valueOf());
    const gardenBlob = gardenPosts.length
      ? helper.encrypt_payload(
          JSON.stringify(
            gardenPosts.map((post) => {
              const parts = getPostDateParts(post.date, helper.date_xml, helper.date);
              return { title: post.title, url: helper.url_for(post.link || post.path), date: `${parts.label}, ${post.date.year()}`, dateXml: parts.xml };
            }),
          ),
        )
      : null;
    sharedGarden = { gardenCount: gardenPosts.length, gardenBlob };
    perLang.set("__garden__", sharedGarden);
  }

  const entry = { publicPostCount, baseTopicTags, ...sharedGarden };
  perLang.set(cacheKey, entry);
  return entry;
}

function getTopicTags(siteTags, page, config, helper, site) {
  const langKey = helper.language_key(page);
  const currentTag = page.tag;
  const cached = getSiteArchiveStats(site, langKey, config, helper);
  if (cached) {
    return cached.baseTopicTags.map((tag) => ({ ...tag, current: currentTag === tag.name }));
  }

  return collectTags(siteTags)
    .map((tag) => {
      if (!tag?.length) return null;

      const posts = helper.is_i18n_enabled() ? filterByLanguage(tag.posts, langKey, config || {}) : tag.posts;
      const count = posts?.length || 0;
      if (!count) return null;

      return {
        name: tag.name,
        count,
        url: helper.localized_tag_url(tag, langKey),
        current: currentTag === tag.name,
      };
    })
    .filter(Boolean)
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
}

function getPostDateParts(postDate, dateXml, date) {
  const xml = dateXml(postDate);
  const parsed = parseISO(xml);

  return {
    label: isValidDate(parsed) ? formatMonthDay(parsed) : date(postDate),
    xml,
  };
}

function getPostTags(post, tagUrl) {
  return collectTags(post?.tags)
    .filter((tag) => tag?.name)
    .map((tag) => ({ name: tag.name, url: tagUrl(tag) }));
}

// 季节组：迁移为带微小序列计数的标题风格（如 Autumn / 02）
function renderSeasonGroup({ posts, title, yearLabel, years, marker, sectionId, formatReadTime, coverInfo, tagUrl, albumsFor, url_for, date_xml, date }) {
  const countStr = String(posts.length).padStart(2, "0");
  return (
    <section id={sectionId} class={`archive-group ${marker}`} data-years={years} aria-labelledby={`${sectionId}-title`}>
      <h2 id={`${sectionId}-title`} class="archive-group__header">
        <a class="archive-group__link archive-folio" href={`#${sectionId}`} aria-label={`${title} ${yearLabel}`}>
          <span class="archive-folio__title">{title}</span>
          <span class="archive-folio__year">{yearLabel}</span>
          <span class="archive-folio__sep">/</span>
          <span class="archive-folio__count">{countStr}</span>
        </a>
      </h2>
      <ol class="archive-list">
        {posts.map((post) => {
          const postDate = getPostDateParts(post.date, date_xml, date);
          const excerpt = post.excerpt ? post.excerpt.trim() : null;
          const readMinutes = excerpt ? estimateReadMinutes(post._content) : 0;
          const media = coverInfo(post.cover);
          return (
            <ArticleMedia
              key={post.path}
              url={url_for(post.link || post.path)}
              title={post.title}
              date={postDate.label}
              dateXml={postDate.xml}
              year={post.date.year()}
              excerpt={excerpt}
              cover={media.src}
              coverBleed={media.bleed}
              coverBleedSoft={media.soft}
              tags={getPostTags(post, tagUrl)}
              albums={albumsFor(post)}
              readTime={readMinutes ? formatReadTime(readMinutes) : null}
            />
          );
        })}
      </ol>
    </section>
  );
}

function renderTopicItem(tag, { variant = "row" } = {}) {
  return (
    <a
      key={tag.url}
      class={`archive-topic__item archive-topic__item--${variant}`}
      data-topic-item
      data-topic-name={String(tag.name).toLowerCase()}
      href={tag.url}
      aria-current={tag.current ? "page" : null}
    >
      <span class="archive-topic__lead">
        <span class="archive-topic__dot" aria-hidden="true"></span>
        <span class="archive-topic__name">{tag.name}</span>
      </span>
      <span class="archive-topic__count">{tag.count}</span>
    </a>
  );
}

function renderTopicPickerShell({ tags: allTags, allPosts, topicListLabel, closeLabel, filterLabel, emptyLabel, commonLabel, cityLabel, restLabel }) {
  const cities = allTags.filter((tag) => isCityTag(tag.name)).sort((a, b) => b.count - a.count || String(a.name).localeCompare(String(b.name)));
  const tags = allTags.filter((tag) => !isCityTag(tag.name));
  const byCount = [...tags].sort((a, b) => b.count - a.count || String(a.name).localeCompare(String(b.name)));
  const common = byCount.slice(0, COMMON_TOPIC_LIMIT);
  const commonNames = new Set(common.map((tag) => tag.name));
  const rest = tags.filter((tag) => !commonNames.has(tag.name));
  let bandIndex = 0;

  return (
    <div class="archive-topic-picker__shell">
      <header class="archive-topic-picker__head">
        <div class="archive-topic-picker__heading">
          <h2 class="archive-topic-picker__title">{topicListLabel}</h2>
          <span class="archive-topic-picker__tally" data-topic-tally data-total={String(allTags.length)}>
            {allTags.length}
          </span>
        </div>
        <div class="archive-topic-picker__actions">
          {allPosts ? (
            <a class="archive-topic-picker__all" href={allPosts.url} aria-current={allPosts.current ? "page" : null}>
              <span>{allPosts.name}</span>
              <span class="archive-topic__count">{allPosts.count}</span>
            </a>
          ) : null}
          <button
            type="button"
            class="archive-topic-picker__close"
            popovertarget="archive-topic-picker"
            popovertargetaction="hide"
            aria-label={closeLabel}
          >
            <Icon name="x" size={18} />
          </button>
        </div>
      </header>

      <div class="archive-topic-picker__filter">
        <Icon name="search" size={15} class="archive-topic-picker__search-icon" />
        <input
          type="search"
          class="archive-topic-picker__search"
          data-topic-search
          placeholder={filterLabel}
          aria-label={filterLabel}
          autocomplete="off"
          spellcheck="false"
        />
        <button type="button" class="archive-topic-picker__clear" data-topic-clear aria-label={closeLabel} hidden>
          <Icon name="x" size={14} />
        </button>
      </div>

      <nav class="archive-topic-picker__body" aria-label={topicListLabel}>
        {common.length ? (
          <section
            class="archive-topic-picker__section archive-topic-picker__section--primary"
            style={`--band:${bandIndex++}`}
            data-topic-group
            aria-label={commonLabel}
          >
            <header class="archive-topic-picker__section-head">
              <h3 class="archive-topic-picker__label">{commonLabel}</h3>
              <span class="archive-topic-picker__section-count" data-topic-group-count>
                {String(common.length).padStart(2, "0")}
              </span>
            </header>
            <div class="archive-topic-picker__grid archive-topic-picker__grid--primary">
              {common.map((tag) => renderTopicItem(tag, { variant: "primary" }))}
            </div>
          </section>
        ) : null}

        {cities.length ? (
          <section
            class="archive-topic-picker__section archive-topic-picker__section--cities"
            style={`--band:${bandIndex++}`}
            data-topic-group
            aria-label={cityLabel}
          >
            <header class="archive-topic-picker__section-head">
              <h3 class="archive-topic-picker__label">{cityLabel}</h3>
              <span class="archive-topic-picker__section-count" data-topic-group-count>
                {String(cities.length).padStart(2, "0")}
              </span>
            </header>
            <div class="archive-topic-picker__chips">{cities.map((tag) => renderTopicItem(tag, { variant: "chip" }))}</div>
          </section>
        ) : null}

        {rest.length ? (
          <section
            class="archive-topic-picker__section archive-topic-picker__section--rest"
            style={`--band:${bandIndex++}`}
            data-topic-group
            aria-label={restLabel}
          >
            <header class="archive-topic-picker__section-head">
              <h3 class="archive-topic-picker__label">{restLabel}</h3>
              <span class="archive-topic-picker__section-count" data-topic-group-count>
                {String(rest.length).padStart(2, "0")}
              </span>
            </header>
            <div class="archive-topic-picker__grid archive-topic-picker__grid--compact">
              {rest.map((tag) => renderTopicItem(tag, { variant: "row" }))}
            </div>
          </section>
        ) : null}

        <p class="archive-topic-picker__empty" data-topic-empty hidden>
          {emptyLabel}
        </p>
      </nav>
    </div>
  );
}

function renderTopicPicker(opts, stats, currentTag) {
  if (stats) {
    if (!stats.topicPickerBaseHtml) {
      stats.topicPickerBaseHtml = renderToStaticMarkup(
        renderTopicPickerShell({
          ...opts,
          tags: stats.baseTopicTags,
          allPosts: opts.allPosts ? { ...opts.allPosts, current: false } : null,
        }),
      );
    }
    let html = stats.topicPickerBaseHtml;
    if (!currentTag) {
      html = html.replace('class="archive-topic-picker__all"', 'class="archive-topic-picker__all" aria-current="page"');
    } else {
      const marker = `data-topic-name="${escapeHTML(String(currentTag).toLowerCase())}"`;
      html = html.replace(marker, `${marker} aria-current="page"`);
    }
    return (
      <div
        id="archive-topic-picker"
        class="archive-topic-picker"
        popover="auto"
        role="dialog"
        tabindex="-1"
        aria-label={opts.topicListLabel}
        dangerouslySetInnerHTML={{ __html: html }}
      ></div>
    );
  }
  return (
    <div id="archive-topic-picker" class="archive-topic-picker" popover="auto" role="dialog" tabindex="-1" aria-label={opts.topicListLabel}>
      {renderTopicPickerShell(opts)}
    </div>
  );
}

function renderGarden({ title, placeholder, unlockLabel, errorLabel, blob }) {
  return (
    <section id="archive-garden" class="archive-garden" data-state="locked" aria-label={title}>
      <form class="gate archive-garden__gate" autocomplete="off">
        <div class="gate__field">
          <span class="gate__mark" aria-hidden="true">
            ✳
          </span>
          <input class="gate__input" type="password" name="password" placeholder={placeholder} aria-label={placeholder} enterkeyhint="done" autocomplete="current-password" required />
          <button class="gate__submit" type="submit">
            {unlockLabel}
          </button>
        </div>
        <p class="gate__error" role="alert">
          {errorLabel}
        </p>
      </form>
      <div class="archive-garden__list"></div>
      <div class="encrypted-data" hidden>
        {blob}
      </div>
    </section>
  );
}

module.exports = class extends Component {
  render() {
    const { config, page, site, helper } = this.props;
    const { url_for, date_xml, date } = helper;
    const langKey = helper.language_key(page);
    const isTagPage = Boolean(page.tag);

    const visiblePosts = collectPosts(page.posts).filter((post) => !isEncrypted(post));
    const totalVisiblePosts = visiblePosts.length;

    const stats = getSiteArchiveStats(site, langKey, config, helper);
    const publicPostCount = stats ? stats.publicPostCount : 0;
    const gardenCount = stats ? stats.gardenCount : 0;
    const gardenBlob = stats ? stats.gardenBlob : null;

    const groups = groupPostsBySeason(visiblePosts);
    const topicTags = getTopicTags(site?.tags, page, config, helper, site);

    const yearCounts = new Map();
    for (const post of visiblePosts) yearCounts.set(post.date.year(), (yearCounts.get(post.date.year()) || 0) + 1);
    const archiveYears = [...yearCounts].map(([year, count]) => ({ year, count })).sort((a, b) => b.year - a.year);
    const yearList = archiveYears.map(({ year }) => String(year));
    const buildYear = String(new Date().getFullYear());
    const defaultYearIndex = Math.max(0, yearList.indexOf(yearList.includes(buildYear) ? buildYear : yearList[0]));
    const defaultYear = yearList[defaultYearIndex];
    const hasYearSwitcher = !isTagPage && archiveYears.length > 1;

    const writingsWord = totalVisiblePosts === 1 ? "writing" : "writings";
    const gardenCountLabel = `${gardenCount} ${gardenCount === 1 ? "writing" : "writings"}`;
    const formatReadTime = (minutes) => `${minutes} min`;

    const coverInfo = (cover) => {
      if (!cover) return { src: null, bleed: null, soft: false };
      const raw = url_for(cover);
      const canResize = helper.image_resize_supported(raw);
      const src = canResize ? withImageParams(raw, { w: 1200 }) : raw;
      const meta = typeof helper.image_metadata === "function" ? helper.image_metadata(raw) : null;
      if (meta?.dataURL) return { src, bleed: meta.dataURL, soft: false };
      if (canResize) return { src, bleed: withImageParams(raw, { w: 48, q: 35 }), soft: true };
      return { src, bleed: src, soft: true };
    };

    const articleList = groups.map((group) =>
      renderSeasonGroup({
        posts: group.posts,
        title: getSeasonName(group),
        yearLabel: getSeasonYearLabel(group),
        years: group.startYear === group.endYear ? String(group.startYear) : `${group.startYear} ${group.endYear}`,
        marker: group.season.toLowerCase(),
        sectionId: getSectionId(group),
        formatReadTime,
        coverInfo,
        tagUrl: (tag) => helper.localized_tag_url(tag, helper.language_key(page)),
        albumsFor: (post) => getPostAlbums(post, site?.data?.gallery, helper, page),
        url_for,
        date_xml,
        date,
      }),
    );

    return (
      <main class="archive-page" data-view="archive" data-garden-unlocked="false" data-year={hasYearSwitcher ? defaultYear : "all"}>
        <div class="archive-hero">
          <div class="archive-hero__title">
            <h1 id="archive-title" class="archive-watermark" data-garden-title="Secret Archive">
              <span class="archive-watermark__word">{ARCHIVE_TITLE}</span>
              {gardenBlob ? (
                <span class="archive-watermark__mark" aria-hidden="true">
                  ✳
                </span>
              ) : null}
              {hasYearSwitcher ? (
                <button
                  type="button"
                  class="archive-year"
                  data-year-counts={archiveYears.map(({ year, count }) => `${year}:${count}`).join(" ")}
                  data-total-count={String(totalVisiblePosts)}
                  data-switch-label={helper.__("archive.year_switch")}
                  aria-haspopup="listbox"
                  aria-expanded="false"
                  aria-controls="archive-year-picker"
                  aria-label={`${defaultYear} ${helper.__("archive.year_switch")}`}
                >
                  <span class="archive-year__value">{`’${defaultYear.slice(-2)}`}</span>
                </button>
              ) : null}
            </h1>

            {/* 刊头注记：公开归档与秘密归档共用同一基线与右侧操作区 */}
            <div class="archive-masthead">
              <p class="archive-masthead__col archive-masthead__stat archive-masthead__stat--public">
                {isTagPage ? <span class="archive-masthead__subject">{page.tag} </span> : null}
                <span class="archive-masthead__count">
                  <span data-archive-count>{totalVisiblePosts}</span> <span data-archive-count-word>{writingsWord}</span>
                </span>
              </p>
              {gardenBlob ? <p class="archive-masthead__col archive-masthead__stat archive-masthead__stat--garden">{gardenCountLabel}</p> : null}
              {gardenBlob ? (
                <div class="archive-masthead__controls">
                  <button
                    type="button"
                    class="archive-garden-action archive-garden-action--lock"
                    data-garden-lock
                    title={helper.__("encrypt.garden_lock")}
                    aria-label={helper.__("encrypt.garden_lock")}
                    hidden
                  >
                    <Icon name="lock" size={13} />
                    <span>{helper.__("encrypt.garden_lock")}</span>
                  </button>
                  <button
                    type="button"
                    class="archive-garden-action archive-garden-action--back"
                    data-garden-exit
                    title={ARCHIVE_TITLE}
                    aria-label={ARCHIVE_TITLE}
                  >
                    <Icon name="arrow-left" size={14} />
                    <span>{ARCHIVE_TITLE}</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {hasYearSwitcher ? (
          <div id="archive-year-picker" class="popup-card archive-year-picker" popover="auto" role="listbox" aria-label={helper.__("archive.year_switch")}>
            {archiveYears.map(({ year, count }) => (
              <button
                key={String(year)}
                type="button"
                class="archive-year-picker__item"
                role="option"
                data-year-option={String(year)}
                aria-selected={String(year) === defaultYear ? "true" : "false"}
              >
                <span class="archive-year-picker__label">{year}</span>
                <span class="archive-year-picker__count">{count}</span>
              </button>
            ))}
            <button
              type="button"
              class="archive-year-picker__item archive-year-picker__item--all"
              role="option"
              data-year-option="all"
              aria-selected="false"
            >
              <span class="archive-year-picker__label">All</span>
              <span class="archive-year-picker__count">{totalVisiblePosts}</span>
            </button>
          </div>
        ) : null}

        {renderTopicPicker(
          {
            tags: topicTags,
            allPosts: {
              name: "All Posts",
              count: publicPostCount,
              url: helper.localized_url_for(config.archive_generator?.path || "archives"),
              current: !isTagPage,
            },
            topicListLabel: "Topics",
            closeLabel: "Close",
            filterLabel: "Filter…",
            emptyLabel: "No results",
            commonLabel: "Most used",
            cityLabel: "Cities",
            restLabel: "All topics",
          },
          stats,
          page.tag,
        )}

        {gardenBlob
          ? renderGarden({
              title: helper.__("encrypt.garden"),
              placeholder: helper.__("encrypt.placeholder"),
              unlockLabel: helper.__("encrypt.unlock"),
              errorLabel: helper.__("encrypt.error"),
              blob: gardenBlob,
            })
          : null}

        {/* 核心展示区：按季度编排，点击任意篇目展开全屏沉浸式预览 */}
        <div class="archive-body">
          <div class="archive-groups">{articleList}</div>
        </div>

        {/* 全屏沉浸式文章预览（氛围漫染无卡片画布 + 封面图版 + 摘要与元数据账本 + 连续翻阅） */}
        <div
          id="archive-preview-popover"
          class="archive-preview"
          popover="auto"
          role="dialog"
          tabindex="-1"
          aria-label="Article preview"
          data-has-cover="false"
          data-has-meta="false"
        >
          <div class="archive-preview__bleed" aria-hidden="true">
            <div class="archive-preview__bleed-layer" data-bleed-slot="0"></div>
            <div class="archive-preview__bleed-layer" data-bleed-slot="1"></div>
          </div>

          <header class="archive-preview__bar">
            <span class="archive-preview__counter" data-preview-counter></span>
          </header>

          <div class="archive-preview__stage" data-preview-stage>
            <article class="archive-preview__content" data-preview-content>
              <a class="archive-preview__cover-link" data-cover-wrap hidden>
                <figure class="archive-preview__cover">
                  <img class="archive-preview__lqip" alt="" aria-hidden="true" decoding="async" />
                  <img class="archive-preview__img" alt="" decoding="async" />
                </figure>
              </a>
              <div class="archive-preview__copy">
                <div class="archive-preview__copy-main">
                  <div class="archive-preview__dateline">
                    <time class="archive-preview__date"></time>
                    <span class="archive-preview__sep" data-read-sep aria-hidden="true" hidden>
                      ·
                    </span>
                    <span class="archive-preview__read" hidden></span>
                  </div>
                  <h2 class="archive-preview__title">
                    <a class="archive-preview__title-link"></a>
                  </h2>
                  <div class="archive-preview__excerpt"></div>
                  <a class="archive-preview__read-inline" data-preview-read>
                    <span>Read</span>
                    <Icon name="arrow-up-right" size={14} />
                  </a>
                </div>
                <dl class="archive-preview__meta" hidden></dl>
              </div>
            </article>
          </div>

          <footer class="archive-preview__foot">
            <div class="archive-preview__nav">
              <button type="button" class="archive-preview__step archive-preview__step--prev" data-preview-prev aria-label="Previous writing">
                <Icon name="arrow-left" size={15} />
                <span class="archive-preview__step-label" data-preview-prev-label></span>
              </button>
              <button type="button" class="archive-preview__step archive-preview__step--next" data-preview-next aria-label="Next writing">
                <span class="archive-preview__step-label" data-preview-next-label></span>
                <Icon name="arrow-right" size={15} />
              </button>
            </div>
            <a class="archive-preview__read-btn archive-preview__read-btn--foot" data-preview-read>
              <span>Read</span>
              <Icon name="arrow-up-right" size={14} />
            </a>
          </footer>
        </div>
      </main>
    );
  }
};
