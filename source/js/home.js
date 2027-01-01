import { runWhenActivated } from "./main.js";
import { getFullscreenPreview } from "./components/fullscreen-preview.js";

function initHomeInteractions() {
  const brandTrigger = document.querySelector("[data-home-brand-toggle]");
  const brandTray = document.getElementById("home-identity-tray");

  const setBrandOpen = (open, { restoreFocus = false } = {}) => {
    if (!brandTrigger || !brandTray) return;
    brandTrigger.setAttribute("aria-expanded", String(open));
    brandTray.dataset.open = String(open);
    brandTray.setAttribute("aria-hidden", String(!open));
    brandTray.inert = !open;
    if (!open && restoreFocus) brandTrigger.focus({ preventScroll: true });
  };

  if (brandTrigger && brandTray) {
    brandTrigger.addEventListener("click", () => setBrandOpen(brandTray.dataset.open !== "true"));
  }

  if (typeof HTMLElement.prototype.showPopover === "function") {
    const preview = getFullscreenPreview();
    for (const trigger of document.querySelectorAll("a[data-home-preview]")) {
      const template = document.getElementById(trigger.dataset.homePreview);
      if (!(template instanceof HTMLTemplateElement)) continue;
      trigger.addEventListener("click", (event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        setBrandOpen(false);
        const content = template.content.cloneNode(true);
        preview.open({
          trigger, label: "Archive collections", keyboard: event.detail === 0, kind: "archives",
          itemCount: content.querySelectorAll(".fullscreen-preview__item").length,
          content: [...content.childNodes],
        });
        event.preventDefault();
      });
    }
  }

  document.addEventListener("keydown", (event) => {
    if (!event.defaultPrevented && event.key === "Escape" && brandTray?.dataset.open === "true") {
      event.preventDefault();
      setBrandOpen(false, { restoreFocus: true });
    }
  });
  document.addEventListener("pointerdown", (event) => {
    if (brandTray?.dataset.open === "true" && !brandTray.contains(event.target) && !brandTrigger?.contains(event.target)) {
      setBrandOpen(false);
    }
  });
  window.addEventListener("pagehide", () => setBrandOpen(false));
}

runWhenActivated(initHomeInteractions);
