const { Component } = require("../include/util/common");
const { filterByLanguage } = require("../include/util/i18n");
const { isEncrypted } = require("../include/hexo/encrypt");

// 固定指针的光学聚焦年份刻度尺：年份只在刻度线上出现一次，靠近指针时连续放大聚焦。
// 点击未对准的年份平滑拨至指针预览篇数，点击已对准年份或上方计数直接进入该年归档。
const ARCHIVE_SCALE_SCRIPT = `(function () {
  var root = document.querySelector(".home-archive");
  var viewport = root && root.querySelector(".home-archive__viewport");
  if (!viewport) return;
  var ticks = [].slice.call(viewport.querySelectorAll("[data-home-year]"));
  var count = root.querySelector("[data-home-count]");
  var countText = root.querySelector("[data-home-count-text]");
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var KEY = "gnix:home-year";
  var active = null;
  var drag = null;
  var dragged = false;
  var wheelTimer = 0;
  var frame = 0;

  function position(tick) { return tick.parentElement.offsetLeft; }
  function stepSize() { return (ticks[0] && ticks[0].parentElement.offsetWidth) || 96; }
  function nearest() {
    return ticks.reduce(function (best, tick) {
      return Math.abs(position(tick) - viewport.scrollLeft) < Math.abs(position(best) - viewport.scrollLeft) ? tick : best;
    }, ticks[0]);
  }
  function updateFocus() {
    frame = 0;
    var step = Math.max(1, stepSize());
    var left = viewport.scrollLeft;
    ticks.forEach(function (tick) {
      var dist = Math.abs(position(tick) - left);
      var focus = Math.max(0, Math.min(1, 1 - dist / (step * 0.95)));
      tick.style.setProperty("--focus", focus.toFixed(3));
    });
  }
  function scheduleFocus() {
    if (!frame) frame = requestAnimationFrame(updateFocus);
  }
  function select(tick) {
    if (!tick || tick === active) return;
    active = tick;
    ticks.forEach(function (t) {
      if (t === tick) {
        t.setAttribute("data-tuned", "true");
        t.setAttribute("aria-current", "true");
      } else {
        t.removeAttribute("data-tuned");
        t.removeAttribute("aria-current");
      }
    });
    if (count) {
      var writings = Number(tick.dataset.homeYearCount || 0);
      var label = writings + (writings === 1 ? " writing" : " writings");
      if (countText) countText.textContent = label;
      else count.textContent = label;
      count.href = tick.href;
      count.setAttribute("aria-label", tick.getAttribute("aria-label"));
    }
    try { sessionStorage.setItem(KEY, tick.dataset.homeYear); } catch (e) {}
  }
  function align(tick, smooth) {
    viewport.scrollTo({ left: position(tick), behavior: smooth && !reduced.matches ? "smooth" : "instant" });
    select(tick);
    updateFocus();
  }
  function settle() {
    var tick = nearest();
    viewport.classList.remove("is-scrubbing");
    align(tick, true);
  }

  var restored = ticks[0];
  try {
    var saved = sessionStorage.getItem(KEY);
    restored = ticks.filter(function (t) { return t.dataset.homeYear === saved; })[0] || restored;
  } catch (e) {}
  align(restored, false);

  viewport.addEventListener("scroll", function () {
    select(nearest());
    scheduleFocus();
  }, { passive: true });
  viewport.addEventListener("focusin", function (event) {
    var tick = event.target.closest("[data-home-year]");
    if (tick && tick.matches(":focus-visible")) align(tick, false);
  });
  viewport.addEventListener("keydown", function (event) {
    var index = ticks.indexOf(active);
    if (event.key === "ArrowRight") index = Math.min(index + 1, ticks.length - 1);
    else if (event.key === "ArrowLeft") index = Math.max(index - 1, 0);
    else if (event.key === "Home") index = 0;
    else if (event.key === "End") index = ticks.length - 1;
    else return;
    event.preventDefault();
    align(ticks[index], true);
    if (event.target.closest("[data-home-year]")) ticks[index].focus({ preventScroll: true });
  });

  viewport.addEventListener("pointerdown", function (event) {
    dragged = false;
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    clearTimeout(wheelTimer);
    viewport.classList.remove("is-scrubbing");
    drag = { id: event.pointerId, x: event.clientX, left: viewport.scrollLeft };
  });
  viewport.addEventListener("pointermove", function (event) {
    if (!drag || event.pointerId !== drag.id) return;
    var dx = event.clientX - drag.x;
    if (!dragged && Math.abs(dx) < 8) return;
    if (!dragged) {
      dragged = true;
      viewport.classList.add("is-scrubbing");
      viewport.setPointerCapture(event.pointerId);
    }
    viewport.scrollLeft = drag.left - dx;
  });
  function release(event) {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    if (dragged) settle();
  }
  viewport.addEventListener("pointerup", release);
  viewport.addEventListener("pointercancel", release);
  viewport.addEventListener("lostpointercapture", release);
  viewport.addEventListener("pointerleave", function () { if (!dragged) drag = null; });
  viewport.addEventListener("dragstart", function (event) { event.preventDefault(); });
  viewport.addEventListener("click", function (event) {
    if (dragged && event.detail !== 0) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    var tick = event.target.closest("[data-home-year]");
    if (!tick) return;
    // 未对准指针的年份点击后先平滑转到指针下预览；已对准的年份直接打开归档。
    if (tick !== active && event.detail !== 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
      event.preventDefault();
      align(tick, true);
      return;
    }
    select(tick);
  }, true);

  viewport.addEventListener("wheel", function (event) {
    if (event.ctrlKey || event.deltaX || !event.deltaY || ticks.length < 2) return;
    var max = viewport.scrollWidth - viewport.clientWidth;
    if ((event.deltaY < 0 && viewport.scrollLeft <= 0) || (event.deltaY > 0 && viewport.scrollLeft >= max - 1)) return;
    event.preventDefault();
    clearTimeout(wheelTimer);
    viewport.classList.add("is-scrubbing");
    var unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientWidth : 1;
    viewport.scrollLeft += event.deltaY * unit;
    wheelTimer = setTimeout(function () { wheelTimer = 0; settle(); }, 120);
  }, { passive: false });
  if ("ResizeObserver" in window) {
    new ResizeObserver(function () { if (!drag && !wheelTimer) align(active, false); }).observe(viewport);
  }
})();`;

const writingsLabel = (count) => `${count} ${count === 1 ? "writing" : "writings"}`;

function collectPosts(collection) {
  const posts = [];
  if (collection?.each) {
    collection.each((post) => posts.push(post));
  } else if (Array.isArray(collection)) {
    posts.push(...collection);
  }
  return posts;
}

function getLanguagePosts(sitePosts, { page, config, helper }) {
  const langKey = helper.language_key(page);
  const collection = helper.is_i18n_enabled() ? filterByLanguage(sitePosts, langKey, config || {}) : sitePosts;
  return collectPosts(collection);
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
    const archiveUrl = helper.localized_url_for(config.archive_generator?.path || "archives");
    const yearUrl = (year) => `${archiveUrl}${archiveUrl.includes("?") ? "&" : "?"}year=${year}`;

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
          {/* 身份与简介各成一栏。 */}
          <div class="home-hero__top">
            <div class="home-hero__brand" style={`--i:${order++}`}>
              <h1 class="home-hero__title">{title}</h1>
              <p class="home-hero__pronunciation">/nɪkˈsaɪdʒ oʊɡ/</p>
            </div>

            <div class="home-hero__about" style={`--i:${order++}`}>
              <div class="home-hero__lead">
                <p class="home-hero__intro">I was born in Qingdao, Shandong, in 2004.</p>
                <p class="home-hero__intro home-hero__intro--muted">This space archives my essays and technical notes.</p>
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
          <div class="home-hero__bottom">
            <nav class="home-hero__caption home-archive" style={`--i:${order++}`} aria-label="Archive">
              <div class="home-archive__heading">
                <a class="home-archive__count" data-home-count="" href={years.length ? yearUrl(years[0].year) : archiveUrl} aria-label={years.length ? `${years[0].year}, ${writingsLabel(years[0].count)}` : null}>
                  <span data-home-count-text="">{writingsLabel(years[0]?.count || 0)}</span>
                  <span class="home-archive__count-arrow" aria-hidden="true">↗</span>
                </a>
              </div>

              {/* 指针固定在第一格；年份仅在刻度上出现一次，经过指针时连续放大聚焦。 */}
              {years.length ? (
                <div class="home-archive__scale">
                  <span class="home-archive__needle" aria-hidden="true"></span>
                  <section class="home-archive__viewport" tabindex="0" aria-label="Scroll to choose a year. Use the arrow keys, then open the tuned year.">
                    <ul class="home-archive__years">
                      {years.map(({ year, count }, index) => (
                        <li key={year}>
                          <a
                            class="home-archive__year"
                            href={yearUrl(year)}
                            style={index === 0 ? "--focus:1" : "--focus:0"}
                            data-home-year={year}
                            data-home-year-count={count}
                            data-tuned={index === 0 ? "true" : undefined}
                            aria-current={index === 0 ? "true" : undefined}
                            aria-label={`${year}, ${writingsLabel(count)}`}
                          >
                            <span class="home-archive__tick"></span>
                            <span class="home-archive__year-value">
                              <span>{year}</span>
                              <span class="home-archive__year-arrow" aria-hidden="true">↗</span>
                            </span>
                          </a>
                        </li>
                      ))}
                      {/* 尾段留白，保证最早一年也能停在指针下，不伪造更多年份。 */}
                      <li class="home-archive__origin" aria-hidden="true"></li>
                    </ul>
                  </section>
                </div>
              ) : null}
            </nav>
          </div>
        </section>

        {years.length ? <script dangerouslySetInnerHTML={{ __html: ARCHIVE_SCALE_SCRIPT }} /> : null}
      </main>
    );
  }
};
