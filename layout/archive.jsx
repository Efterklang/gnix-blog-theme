const { renderToStaticMarkup } = require("inferno-server");
const { Component, isValidDate, parseISO, formatMonthDay } = require("../include/util/common");
const { escapeHTML } = require("../include/util/text");
const ArticleMedia = require("./common/article_media");
const ArchiveYearPicker = require("./common/archive_year_picker");
const { Icon } = require("../include/util/lucide");
const { filterByLanguage, getDefaultLanguageKey } = require("../include/util/i18n");
const { isEncrypted } = require("../include/hexo/encrypt");

const COMMON_TOPIC_LIMIT = 12;
// 城市标签：中文名与拼音都认，大小写不敏感；新城市直接往这里加
const CITY_NAMES = ["上海", "苏州", "青岛", "成都", "安顺", "shanghai", "suzhou", "qingdao", "chengdu", "anshun"];
const isCityTag = (name) => CITY_NAMES.includes(String(name).trim().toLowerCase());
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
    sharedGarden = { gardenBlob };
    perLang.set("__garden__", sharedGarden);
  }

  const entry = { baseTopicTags, ...sharedGarden };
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

function renderSeasonGroup({ posts, title, yearLabel, years, marker, sectionId, url_for, date_xml, date }) {
  return (
    <section id={sectionId} class={`archive-group ${marker}`} data-years={years} aria-labelledby={`${sectionId}-title`}>
      <h2 id={`${sectionId}-title`} class="archive-group__header">
        <a class="archive-group__link archive-folio text-xs" href={`#${sectionId}`} aria-label={`${title} ${yearLabel}`}>
          <span class="archive-folio__title">{title}</span>
          <span class="archive-folio__year">{yearLabel}</span>
        </a>
      </h2>
      <ol class="archive-list">
        {posts.map((post) => {
          const postDate = getPostDateParts(post.date, date_xml, date);
          return (
            <ArticleMedia
              key={post.path}
              url={url_for(post.link || post.path)}
              title={post.title}
              date={postDate.label}
              dateXml={postDate.xml}
              year={post.date.year()}
            />
          );
        })}
      </ol>
    </section>
  );
}

function renderTopicItem(tag, { variant = "row" } = {}) {
  const sizeClass = variant === "primary" ? "text-base" : "text-sm";
  return (
    <a
      key={tag.url}
      class={`archive-topic__item archive-topic__item--${variant} ${sizeClass}`}
      data-topic-item
      data-topic-name={String(tag.name).toLowerCase()}
      href={tag.url}
      aria-current={tag.current ? "page" : null}
    >
      <span class="archive-topic__lead">
        <span class="archive-topic__dot" aria-hidden="true"></span>
        <span class="archive-topic__name">{tag.name}</span>
      </span>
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
          <h2 class="archive-topic-picker__title text-2xl">{topicListLabel}</h2>
        </div>
        <div class="archive-topic-picker__actions">
          {allPosts ? (
            <a class="archive-topic-picker__all text-xs" href={allPosts.url} aria-current={allPosts.current ? "page" : null}>
              <span>{allPosts.name}</span>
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
          class="archive-topic-picker__search text-lg"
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
              <h3 class="archive-topic-picker__label text-xs">{commonLabel}</h3>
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
              <h3 class="archive-topic-picker__label text-xs">{cityLabel}</h3>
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
              <h3 class="archive-topic-picker__label text-xs">{restLabel}</h3>
            </header>
            <div class="archive-topic-picker__grid archive-topic-picker__grid--compact">
              {rest.map((tag) => renderTopicItem(tag, { variant: "row" }))}
            </div>
          </section>
        ) : null}

        <p class="archive-topic-picker__empty text-sm" data-topic-empty hidden>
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
      html = html.replace('class="archive-topic-picker__all text-xs"', 'class="archive-topic-picker__all text-xs" aria-current="page"');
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
          <span class="gate__mark text-xs" aria-hidden="true">
            ✳
          </span>
          <input class="gate__input text-base" type="password" name="password" placeholder={placeholder} aria-label={placeholder} enterkeyhint="done" autocomplete="current-password" required />
          <button class="gate__submit text-xs" type="submit">
            {unlockLabel}
          </button>
        </div>
        <p class="gate__error text-xs" role="alert">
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
    const stats = getSiteArchiveStats(site, langKey, config, helper);
    const gardenBlob = stats ? stats.gardenBlob : null;

    const groups = groupPostsBySeason(visiblePosts);
    const topicTags = getTopicTags(site?.tags, page, config, helper, site);

    const archiveYears = [...new Set(visiblePosts.map((post) => post.date.year()))].sort((a, b) => b - a).map((year) => ({ year }));
    const yearList = archiveYears.map(({ year }) => String(year));
    const buildYear = String(new Date().getFullYear());
    const defaultYearIndex = Math.max(0, yearList.indexOf(yearList.includes(buildYear) ? buildYear : yearList[0]));
    const defaultYear = yearList[defaultYearIndex];
    const hasYearSwitcher = !isTagPage && archiveYears.length > 0;

    const articleList = groups.map((group) =>
      renderSeasonGroup({
        posts: group.posts,
        title: getSeasonName(group),
        yearLabel: getSeasonYearLabel(group),
        years: group.startYear === group.endYear ? String(group.startYear) : `${group.startYear} ${group.endYear}`,
        marker: group.season.toLowerCase(),
        sectionId: getSectionId(group),
        url_for,
        date_xml,
        date,
      }),
    );

    return (
      <main class="archive-page" data-view="archive" data-garden-unlocked="false" data-year={hasYearSwitcher ? defaultYear : "all"}>
        <div class="archive-hero">
          <div class="archive-hero__title">
            <h1 id="archive-title" class="archive-watermark text-3xl" data-garden-title="Secret Archive">
              {hasYearSwitcher ? (
                <button type="button" class="archive-watermark__trigger" aria-haspopup="dialog" aria-controls="archive-year-picker" aria-expanded="false" title={helper.__("archive.year_switch")}>
                  <span class="archive-watermark__word">{ARCHIVE_TITLE}</span>
                </button>
              ) : <span class="archive-watermark__word">{ARCHIVE_TITLE}</span>}
              {gardenBlob ? (
                <span class="archive-watermark__mark text-base" aria-hidden="true">
                  ✳
                </span>
              ) : null}
              {hasYearSwitcher ? (
                <button
                  type="button"
                  class="archive-year text-lg"
                  data-years={yearList.join(" ")}
                  data-switch-label={helper.__("archive.year_switch")}
                  aria-haspopup="dialog"
                  aria-expanded="false"
                  aria-controls="archive-year-picker"
                  aria-label={`${defaultYear} ${helper.__("archive.year_switch")}`}
                >
                  <span class="archive-year__value">{`’${defaultYear.slice(-2)}`}</span>
                </button>
              ) : null}
            </h1>

            <div class="archive-masthead text-sm">
              {isTagPage ? <p class="archive-masthead__subject">{page.tag}</p> : null}
              {gardenBlob ? (
                <div class="archive-masthead__controls">
                  <button
                    type="button"
                    class="archive-garden-action archive-garden-action--lock text-sm"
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
                    class="archive-garden-action archive-garden-action--back text-sm"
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
          <ArchiveYearPicker
            years={archiveYears}
            selected={defaultYear}
            label={helper.__("archive.year_switch")}
            closeLabel={helper.__("article.close")}
            allLabel={helper.__("archive.all_posts")}
          />
        ) : null}

        {renderTopicPicker(
          {
            tags: topicTags,
            allPosts: {
              name: "All Posts",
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

        {/* 核心展示区：按季度编排，标题直接链接到文章首屏 */}
        <div class="archive-body">
          <div class="archive-groups">{articleList}</div>
        </div>

      </main>
    );
  }
};
