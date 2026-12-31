import { getNavbarBreadcrumb, runWhenActivated } from "./main.js";

runWhenActivated(() => {
  const panel = document.getElementById("labs-panel");
  const breadcrumb = getNavbarBreadcrumb();
  const trigger = breadcrumb?.trigger;
  if (!panel || trigger?.dataset.navbarBreadcrumb !== "labs") return;
  const docked = window.matchMedia("(min-width: 1280px)");
  const positionPanel = () => {
    if (docked.matches) return;
    const triggerRect = trigger.getBoundingClientRect();
    const labelRect = (breadcrumb.labelEl || trigger).getBoundingClientRect();
    panel.style.setProperty("--labs-popup-top", `${triggerRect.bottom + 6}px`);
    panel.style.setProperty("--labs-popup-left", `${labelRect.left}px`);
  };
  const revealCurrentLink = () => {
    const link = panel.querySelector('[aria-current="page"]');
    if (!link) return;
    const scroller = docked.matches ? panel : panel.querySelector(".labs-nav");
    const bounds = scroller.getBoundingClientRect();
    const rect = link.getBoundingClientRect();
    if (rect.top < bounds.top || rect.bottom > bounds.bottom) {
      scroller.scrollTop += rect.top - bounds.top - (scroller.clientHeight - rect.height) / 2;
    }
  };

  const syncState = () => {
    const expanded = docked.matches ? !panel.hasAttribute("data-collapsed") : panel.matches(":popover-open");
    trigger.setAttribute("aria-expanded", String(expanded));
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
    syncState();
    if (!panel.hasAttribute("data-collapsed")) requestAnimationFrame(revealCurrentLink);
  });
  panel.addEventListener("beforetoggle", (event) => {
    if (event.newState === "open") positionPanel();
  });
  panel.addEventListener("toggle", (event) => {
    syncState();
    if (event.newState !== "open") return;
    if (trigger.matches(":focus-visible")) panel.querySelector('[aria-current="page"]')?.focus({ preventScroll: true });
    requestAnimationFrame(revealCurrentLink);
  });
  panel.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (event.target.closest("a[href]") && panel.matches(":popover-open")) panel.hidePopover();
  });
  docked.addEventListener("change", () => {
    if (docked.matches && panel.matches(":popover-open")) panel.hidePopover();
    syncState();
  });
  window.addEventListener("resize", () => {
    if (docked.matches || !panel.matches(":popover-open")) return;
    positionPanel();
    requestAnimationFrame(revealCurrentLink);
  }, { passive: true });
  syncState();
});
