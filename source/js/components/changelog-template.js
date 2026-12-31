// Shared by the site renderer and browser so both use the same markup.
const ChangelogTemplate = (() => {
  const version = "2";
  const categories = ["Feat", "uiux", "Perf", "fix", "refactor", "other"];
  const categoryAliases = { feature: "Feat", style: "uiux" };
  const typeNames = { Feat: "New", uiux: "UI", Perf: "Perf", fix: "Fix", refactor: "Refactor", other: "Other" };
  const ui = {
    title: "Changelog",
    nav: "Filter updates",
    filters: "Filters",
    search: "Search updates",
    years: "Year",
    categories: "Type",
    months: "Month",
    all: "All",
    reset: "Reset",
    close: "Close filters",
    clear: "Clear filters",
    count: (n) => `${n} ${n === 1 ? "update" : "updates"}`,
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
    return data.flatMap((group) => group.items.map((item, index) => {
      // Preserve existing fragments; use actual dates for sorting and <time>.
      const [legacyMonth, legacyDay] = item.date.split(".").map((part) => part.padStart(2, "0"));
      const dates = [...item.date.matchAll(/(\d{1,2})\.(\d{1,2})/g)].map(([, month, day]) => ({
        month: `${group.year}-${month.padStart(2, "0")}`,
        iso: `${group.year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`,
        dayNum: Number(day),
      }));
      return {
        ...item,
        category: normalizeCategory(item.category),
        year: String(group.year),
        month: dates[0].month,
        iso: dates[0].iso,
        dayNum: dates[0].dayNum,
        dates,
        anchor: `${group.year}-${legacyMonth}-${legacyDay}`,
        id: `update-${group.year}-${legacyMonth}-${legacyDay}-${index}`,
      };
    })).sort((a, b) => b.iso.localeCompare(a.iso));
  }

  function render(data, language = "cn") {
    const lang = language === "en" ? "en" : "cn";
    const items = entries(data);
    const years = [...new Set(items.map((item) => item.year))];
    const monthGroups = new Map();
    const categoryCounts = Object.fromEntries(categories.map((category) => [category, 0]));
    for (const item of items) {
      if (!monthGroups.has(item.month)) monthGroups.set(item.month, []);
      monthGroups.get(item.month).push(item);
      categoryCounts[item.category]++;
    }
    const months = [...monthGroups.keys()];
    const monthDate = (month) => new Date(`${month}-01T00:00:00Z`);
    const shortMonth = (month) => shortMonthFmt.format(monthDate(month));
    const dayLabel = (item) => item.dates.map((date, index) => `${index === 0 || date.month !== item.dates[index - 1].month ? `${shortMonth(date.month)} ` : ""}${String(date.dayNum).padStart(2, "0")}`).join(/[-–—]/.test(item.date) ? "–" : ", ");
    const yearButtons = `<fieldset class="changelog-popover__section"><legend class="text-sm">${ui.years}</legend><div class="changelog-popover__years"><button type="button" class="changelog-popover__chip text-sm" data-year-btn="all" data-changelog-control aria-pressed="true" disabled>${ui.all}</button>${years.map((year) => `<button type="button" class="changelog-popover__chip text-sm" data-year-btn="${year}" data-changelog-control aria-pressed="false" disabled>${year}</button>`).join("")}</div></fieldset>`;
    const filterButtons = `<fieldset class="changelog-popover__section"><legend class="text-sm">${ui.categories}</legend><div class="changelog-popover__filters"><button type="button" class="changelog-popover__chip text-sm" data-filter="all" data-changelog-control aria-pressed="true" disabled>${ui.all}</button>${categories.map((category) => `<button type="button" class="changelog-popover__chip text-sm" data-filter="${category}" data-changelog-control aria-pressed="false" disabled><i data-kind="${category}" aria-hidden="true"></i>${typeNames[category]}<span class="text-xs" data-category-count="${category}">${categoryCounts[category]}</span></button>`).join("")}</div></fieldset>`;
    const monthLinks = years.map((year) => `<div class="changelog-popover__year-group" data-nav-year="${year}"><span class="changelog-popover__year-label text-xs">${year}</span><div class="changelog-popover__months">${months.filter((month) => month.startsWith(`${year}-`)).map((month) => `<a class="changelog-popover__month text-sm" href="#month-${month}" data-month-link="${month}"><span>${shortMonth(month)}</span><span class="text-xs" data-month-count="${month}">${monthGroups.get(month).length}</span></a>`).join("")}</div></div>`).join("");
    const feed = months.map((month) => {
      const group = monthGroups.get(month);
      const days = [];
      for (const item of group) {
        const last = days[days.length - 1];
        if (last && last.anchor === item.anchor) last.items.push(item);
        else days.push({ iso: item.iso, anchor: item.anchor, dates: item.dates, label: dayLabel(item), items: [item] });
      }
      const daysHtml = days.map((day) => `<div class="changelog-day" id="day-${escapeHtml(day.anchor)}" data-day="${day.dates.map((date) => date.iso).join(" ")}"><div class="changelog-day__rail"><a class="changelog-day__date text-xs" href="#day-${encodeURIComponent(day.anchor)}" aria-label="${day.dates.length > 1 ? `${day.label}, ${day.iso.slice(0, 4)}` : day.iso}"><time datetime="${day.iso}">${day.label}</time></a></div><div class="changelog-day__items">${day.items.map((item) => {
        const content = item[lang] || item.cn || [];
        const title = item.title?.[lang];
        return `<article class="changelog-entry" id="${item.id}" data-category="${escapeHtml(item.category)}"><span class="changelog-kind text-xs" data-kind="${escapeHtml(item.category)}"><i aria-hidden="true"></i>${typeNames[item.category]}</span><div class="changelog-body">${title ? `<h3 class="changelog-entry-title text-base">${escapeHtml(title)}</h3>` : ""}${content.map((paragraph) => `<p>${paragraph}</p>`).join("")}</div></article>`;
      }).join("")}</div></div>`).join("");
      return `<section class="changelog-month" id="month-${month}" data-month="${month}" data-month-label="${shortMonth(month)} ${month.slice(0, 4)}" data-year="${month.slice(0, 4)}" aria-labelledby="heading-${month}"><header class="changelog-month__head"><h2 id="heading-${month}" class="changelog-month__title text-lg">${longMonthFmt.format(monthDate(month))}<span class="changelog-month__year text-sm">${month.slice(0, 4)}</span></h2><span class="changelog-month__count text-xs" data-group-count>${group.length}</span></header><div class="changelog-days">${daysHtml}</div></section>`;
    }).join("");

    return `
      <header class="changelog-header">
        <div class="changelog-header__title">
          <h1 class="text-2xl">${ui.title}</h1>
          <output class="changelog-total text-sm" aria-live="polite" aria-atomic="true">${ui.count(items.length)}</output>
        </div>
        <div class="changelog-toolbar">
          <label class="changelog-search"><span class="changelog-search__label">${ui.search}</span><input type="search" name="q" placeholder="${ui.search}" autocomplete="off" aria-controls="changelog-feed" data-changelog-search data-changelog-control disabled></label>
          <button type="button" class="changelog-filter-trigger text-sm" popovertarget="changelog-nav-popover" aria-haspopup="dialog" aria-expanded="false" aria-label="${ui.nav}" data-changelog-control disabled>Filter<span class="changelog-filter-count text-xs" data-filter-count aria-hidden="true" hidden></span></button>
          <button type="button" class="changelog-reset text-sm" data-clear hidden>${ui.reset}</button>
        </div>
      </header>
      <div id="changelog-nav-popover" class="popup-card changelog-nav-popover" popover="auto" role="dialog" aria-labelledby="changelog-filters-title">
        <header class="changelog-popover__head"><h2 class="text-lg" id="changelog-filters-title">${ui.filters}</h2><button type="button" class="changelog-popover__close" popovertarget="changelog-nav-popover" popovertargetaction="hide" aria-label="${ui.close}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18M6 6l12 12"/></svg></button></header>
        ${yearButtons}${filterButtons}
        <div class="changelog-popover__month-section"><h3 class="text-sm">${ui.months}</h3><nav class="changelog-popover__nav" aria-label="${ui.months}">${monthLinks}</nav><p class="changelog-nav-empty text-sm" hidden>${ui.empty}</p></div>
      </div>
      <div class="changelog-timeline" id="changelog-feed">${feed}<div class="changelog-empty text-base" hidden><p>${ui.empty}</p><button type="button" data-clear>${ui.clear}</button></div></div>`;
  }
  return { render, entries, version, ui, categories, typeNames };
})();

if (typeof module !== "undefined") module.exports = ChangelogTemplate;
if (typeof window !== "undefined") window.__CHANGELOG_TEMPLATE__ = ChangelogTemplate;
