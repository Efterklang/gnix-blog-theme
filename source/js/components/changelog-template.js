// Shared by Hexo and the browser so the feed has one source of markup.
const ChangelogTemplate = (() => {
  const categories = ["Feat", "uiux", "Perf", "fix", "refactor", "other"];
  const categoryAliases = { feature: "Feat", style: "uiux" };
  const typeNames = {
    Feat: "New",
    uiux: "Experience",
    Perf: "Performance",
    fix: "Fixed",
    refactor: "Refactored",
    other: "Other",
  };
  const ui = {
    title: "Changelog",
    nav: "Browse changelog",
    years: "Year",
    categories: "Type",
    months: "Month",
    all: "All",
    reset: "Reset",
    clear: "Clear filters",
    count: (n) => `${n} ${n === 1 ? "update" : "updates"}`,
    more: (n) => `${n} more`,
    empty: "No matching updates",
  };
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const normalizeCategory = (raw) => {
    const key = String(raw || "").trim();
    if (categories.includes(key)) return key;
    const lower = key.toLowerCase();
    return categoryAliases[lower] || categories.find((c) => c.toLowerCase() === lower) || "other";
  };

  const longMonthFmt = new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" });
  const shortMonthFmt = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });

  function entries(data) {
    return data
      .flatMap((group) =>
        group.items.map((item, index) => {
          const [month, day] = item.date.split(".").map((part) => part.padStart(2, "0"));
          return {
            ...item,
            category: normalizeCategory(item.category),
            year: String(group.year),
            month: `${group.year}-${month}`,
            iso: `${group.year}-${month}-${day}`,
            dayNum: Number(day),
            id: `update-${group.year}-${month}-${day}-${index}`,
          };
        }),
      )
      .sort((a, b) => b.iso.localeCompare(a.iso));
  }

  function render(data, language = "cn") {
    const lang = language === "en" ? "en" : "cn";
    const items = entries(data);
    const years = [...new Set(items.map((item) => item.year))];
    const months = [...new Set(items.map((item) => item.month))];

    const monthDate = (month) => new Date(`${month}-01T00:00:00Z`);
    const monthName = (month) => longMonthFmt.format(monthDate(month));
    const shortMonth = (month) => shortMonthFmt.format(monthDate(month));
    const dayLabel = (item) => `${shortMonth(item.month)} ${String(item.dayNum).padStart(2, "0")}`;

    const yearButtons = `<div class="changelog-popover__years" role="group" aria-label="${ui.years}"><button type="button" class="changelog-popover__chip text-xs" data-year-btn="all" aria-pressed="true" disabled>${ui.all}</button>${years
      .map((year) => `<button type="button" class="changelog-popover__chip text-xs" data-year-btn="${year}" aria-pressed="false" disabled>${year}</button>`)
      .join("")}</div>`;

    const filterButtons = `<div class="changelog-popover__filters" role="group" aria-label="${ui.categories}"><button type="button" class="changelog-popover__chip text-xs" data-filter="all" aria-pressed="true" disabled>${ui.all}</button>${categories
      .map(
        (category) =>
          `<button type="button" class="changelog-popover__chip text-xs" data-filter="${category}" aria-pressed="false" disabled><i data-kind="${category}" aria-hidden="true"></i>${typeNames[category]}<span class="text-xs" data-category-count="${category}">${items.filter((item) => item.category === category).length}</span></button>`,
      )
      .join("")}</div>`;

    const monthLinks = years
      .map(
        (year) =>
          `<div class="changelog-popover__year-group" data-nav-year="${year}"><span class="changelog-popover__year-label text-xs">${year}</span><div class="changelog-popover__months">${months
            .filter((month) => month.startsWith(year))
            .map(
              (month) =>
                `<a class="changelog-popover__month text-sm" href="#month-${month}" data-month-link="${month}"><span>${shortMonth(month)}</span><span class="text-xs" data-month-count="${month}">${items.filter((item) => item.month === month).length}</span></a>`,
            )
            .join("")}</div></div>`,
      )
      .join("");

    const feed = months
      .map((month) => {
        const year = month.slice(0, 4);
        const group = items.filter((item) => item.month === month);
        const days = [];
        for (const item of group) {
          const last = days[days.length - 1];
          if (last && last.iso === item.iso) last.items.push(item);
          else days.push({ iso: item.iso, label: dayLabel(item), items: [item] });
        }
        const countStr = String(group.length).padStart(2, "0");
        const daysHtml = days
          .map(
            (day) => `<div class="changelog-day" id="day-${day.iso}" data-day="${day.iso}"><div class="changelog-day__rail"><a class="changelog-day__date text-xs" href="#day-${day.iso}" aria-label="${day.iso}"><time datetime="${day.iso}">${day.label}</time></a><span class="changelog-day__node" aria-hidden="true"></span></div><div class="changelog-day__items">${day.items
              .map((item) => {
                const content = item[lang] || item.cn || [];
                const title = item.title?.[lang];
                const hasTitle = Boolean(title);
                const headParagraphs = content.length > 3 ? content.slice(0, 3) : content;
                const tailParagraphs = content.length > 3 ? content.slice(3) : [];
                const bodyClass = hasTitle ? "changelog-body text-base" : "changelog-body changelog-body--lead text-base";
                const renderParas = (paras) =>
                  paras.length > 1
                    ? `<ul class="changelog-list">${paras.map((p) => `<li>${p}</li>`).join("")}</ul>`
                    : paras.map((p) => `<p>${p}</p>`).join("");
                return `<article class="changelog-entry" id="${item.id}" data-category="${escapeHtml(item.category)}"><span class="changelog-kind text-xs" data-kind="${escapeHtml(item.category)}"><i aria-hidden="true"></i>${typeNames[item.category]}</span>${
                  hasTitle ? `<h3 class="changelog-entry-title text-base">${escapeHtml(title)}</h3>` : ""
                }<div class="${bodyClass}">${renderParas(headParagraphs)}</div>${
                  tailParagraphs.length
                    ? `<details class="changelog-more"><summary class="text-xs">${ui.more(tailParagraphs.length)}</summary><div class="${bodyClass}">${renderParas(tailParagraphs)}</div></details>`
                    : ""
                }</article>`;
              })
              .join("")}</div></div>`,
          )
          .join("");

        return `<section class="changelog-month" id="month-${month}" data-month="${month}" data-month-label="${shortMonth(month)} ${year}" data-year="${year}" aria-labelledby="heading-${month}"><header class="changelog-month__head"><h2 id="heading-${month}" class="changelog-month__title"><span class="changelog-month__name text-2xl">${monthName(month)}</span><span class="changelog-month__year text-xs">${year}</span></h2><span class="changelog-month__count text-xs" data-group-count>${countStr}</span></header><div class="changelog-days">${daysHtml}</div></section>`;
      })
      .join("");

    return `
      <header class="changelog-header">
        <div class="changelog-header__title">
          <h1 class="text-3xl">${ui.title}</h1>
          <div class="changelog-header__meta">
            <output class="changelog-total text-sm" aria-live="polite" aria-atomic="true">${ui.count(items.length)}</output>
            <button type="button" class="changelog-reset text-xs" data-clear hidden>${ui.reset}</button>
          </div>
        </div>
      </header>
      <div id="changelog-nav-popover" class="popup-card changelog-nav-popover" popover="auto" role="dialog" aria-label="${ui.nav}">
        <div class="changelog-popover__section">${yearButtons}</div>
        <div class="changelog-popover__section">${filterButtons}</div>
        <nav class="changelog-popover__nav" aria-label="${ui.months}">${monthLinks}</nav>
      </div>
      <div class="changelog-timeline">
        ${feed}
        <div class="changelog-empty text-base" hidden><p>${ui.empty}</p><button type="button" data-clear>${ui.clear}</button></div>
      </div>`;
  }
  return { render, ui, categories, typeNames };
})();

if (typeof module !== "undefined") module.exports = ChangelogTemplate;
if (typeof window !== "undefined") window.__CHANGELOG_TEMPLATE__ = ChangelogTemplate;
