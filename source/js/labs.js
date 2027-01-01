import { getNavbarBreadcrumb, runWhenActivated } from "./main.js";

runWhenActivated(() => {
  const panel = document.getElementById("labs-panel");
  const breadcrumb = getNavbarBreadcrumb();
  const trigger = breadcrumb?.trigger;
  if (!panel || trigger?.dataset.navbarBreadcrumb !== "labs") return;
  const docked = window.matchMedia("(min-width: 1280px)");
  const collapsedKey = "gnix:labs-collapsed";
  let currentSection = "";
  try {
    panel.toggleAttribute("data-collapsed", localStorage.getItem(collapsedKey) === "1");
  } catch (_) {}
  const revealCurrentLink = () => {
    const link = panel.querySelector('.toc-link[aria-current="location"]') || panel.querySelector('[aria-current="page"]');
    if (!link) return;
    const scroller = panel.querySelector(".reading-panel__scroll");
    const bounds = scroller.getBoundingClientRect();
    const rect = link.getBoundingClientRect();
    if (rect.top < bounds.top || rect.bottom > bounds.bottom) {
      scroller.scrollTop += rect.top - bounds.top - (scroller.clientHeight - rect.height) / 2;
    }
  };

  const syncState = () => {
    const expanded = docked.matches ? !panel.hasAttribute("data-collapsed") : panel.matches(":popover-open");
    trigger.setAttribute("aria-expanded", String(expanded));
    breadcrumb.setLabel(currentSection ? `${breadcrumb.defaultLabel} / ${currentSection}` : breadcrumb.defaultLabel, { animate: false });
    breadcrumb.setLabelVisible(!(docked.matches && expanded));
    if (docked.matches) {
      panel.removeAttribute("role");
      trigger.removeAttribute("aria-haspopup");
    } else {
      panel.setAttribute("role", "dialog");
      trigger.setAttribute("aria-haspopup", "dialog");
    }
  };

  // Match the article panel: a popover on small screens, a docked rail on wide ones.
  trigger.addEventListener("click", (event) => {
    if (!docked.matches) return;
    event.preventDefault();
    panel.toggleAttribute("data-collapsed");
    try {
      if (panel.hasAttribute("data-collapsed")) localStorage.setItem(collapsedKey, "1");
      else localStorage.removeItem(collapsedKey);
    } catch (_) {}
    syncState();
    if (!panel.hasAttribute("data-collapsed")) requestAnimationFrame(revealCurrentLink);
  });
  panel.addEventListener("toggle", (event) => {
    syncState();
    if (event.newState !== "open") return;
    if (trigger.matches(":focus-visible")) (panel.querySelector('.toc-link[aria-current="location"]') || panel.querySelector('[aria-current="page"]'))?.focus({ preventScroll: true });
    requestAnimationFrame(revealCurrentLink);
  });
  panel.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!panel.matches(":popover-open")) return;
    const action = event.target.closest("a[href], button");
    if (!action || action.matches("a[href]")) panel.hidePopover();
    if (!action) trigger.focus({ preventScroll: true });
  });
  docked.addEventListener("change", () => {
    if (docked.matches && panel.matches(":popover-open")) panel.hidePopover();
    syncState();
    if (docked.matches && !panel.hasAttribute("data-collapsed")) requestAnimationFrame(revealCurrentLink);
  });
  window.addEventListener("resize", () => {
    if (docked.matches || !panel.matches(":popover-open")) return;
    requestAnimationFrame(revealCurrentLink);
  }, { passive: true });
  syncState();
  if (docked.matches) requestAnimationFrame(revealCurrentLink);

  const content = document.getElementById("labs-content");
  const sectionLinks = new Map();
  for (const link of panel.querySelectorAll('.toc-link[href^="#"]')) {
    let id = link.getAttribute("href").slice(1);
    try { id = decodeURIComponent(id); } catch (_) {}
    sectionLinks.set(id, link);
  }
  const headings = [...(content?.querySelectorAll(":is(h1, h2, h3, h4, h5, h6)[id]") || [])].filter((heading) => sectionLinks.has(heading.id));
  let currentHeading = null;
  const updateSection = () => {
    let next = null;
    for (const heading of headings) {
      if (heading.getBoundingClientRect().top > innerHeight * 0.25) break;
      next = heading;
    }
    if (next === currentHeading) return;
    if (currentHeading) sectionLinks.get(currentHeading.id)?.removeAttribute("aria-current");
    currentHeading = next;
    const link = next && sectionLinks.get(next.id);
    link?.setAttribute("aria-current", "location");
    currentSection = link?.textContent.trim() || "";
    syncState();
    if (docked.matches && !panel.hasAttribute("data-collapsed")) revealCurrentLink();
  };
  const observer = new IntersectionObserver(updateSection, { rootMargin: "0px 0px -75% 0px" });
  for (const heading of headings) observer.observe(heading);
  window.addEventListener("resize", updateSection, { passive: true });
  updateSection();
});
