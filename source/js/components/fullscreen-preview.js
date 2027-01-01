let sharedPreview;

/** One fullscreen surface for photo previews and the homepage archive index. */
export function getFullscreenPreview() {
  if (sharedPreview) return sharedPreview;

  const element = document.createElement("div");
  element.id = "fullscreen-preview";
  element.className = "fullscreen-preview";
  element.setAttribute("popover", "auto");
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-modal", "true");
  element.tabIndex = -1;
  document.body.append(element);

  const inertBackground = new Set();
  let active = null;

  function setLocked(locked) {
    document.documentElement.classList.toggle("fullscreen-preview-open", locked);
    if (locked) {
      for (const child of document.body.children) {
        if (child === element || child.inert || child.matches("script, style, link")) continue;
        inertBackground.add(child);
        child.inert = true;
      }
    } else {
      for (const child of inertBackground) child.inert = false;
      inertBackground.clear();
    }
  }

  function release() {
    const trigger = active;
    active = null;
    trigger?.setAttribute("aria-expanded", "false");
    setLocked(false);
    return trigger;
  }

  function close({ restoreFocus = true } = {}) {
    const trigger = release();
    if (element.matches(":popover-open")) element.hidePopover();
    if (restoreFocus && trigger?.isConnected) trigger.focus({ preventScroll: true });
  }

  /** Content is owned by the caller; this component owns only the overlay lifecycle. */
  function open({ trigger, label, keyboard = false, kind, content, itemCount = 1 }) {
    if (active === trigger && element.matches(":popover-open")) return;
    close({ restoreFocus: false });
    element.replaceChildren(...content);
    element.dataset.kind = kind;
    element.dataset.keyboard = String(keyboard);
    element.setAttribute("aria-label", label);
    element.style.setProperty("--fullscreen-preview-items", String(Math.max(1, itemCount)));
    active = trigger;
    trigger.setAttribute("aria-expanded", "true");
    element.showPopover();
    setLocked(true);
    element.scrollTop = 0;
    element.querySelector(".fullscreen-preview__deck")?.scrollTo({ left: 0, behavior: "instant" });
    (element.querySelector("a[href]") || element).focus({ preventScroll: true });
  }

  element.addEventListener("beforetoggle", (event) => {
    if (event.newState !== "closed" || !active) return;
    const trigger = release();
    queueMicrotask(() => {
      if (!active && !element.matches(":popover-open") && trigger?.isConnected) trigger.focus({ preventScroll: true });
    });
  });
  element.addEventListener("click", (event) => {
    if (!event.target.closest(".fullscreen-preview__item, .fullscreen-preview__more")) close();
  });
  element.addEventListener("focusin", (event) => {
    event.target.closest(".fullscreen-preview__item")?.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
  });
  document.addEventListener("keydown", (event) => {
    if (!active || !element.matches(":popover-open")) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") {
      const items = [...element.querySelectorAll("a[href], button, input, select, textarea, [tabindex]")]
        .filter((item) => item.tabIndex >= 0 && !item.disabled && item.getClientRects().length);
      const first = items[0], last = items.at(-1), focused = document.activeElement;
      if (!first) { event.preventDefault(); element.focus(); }
      else if (event.shiftKey && (focused === first || !element.contains(focused))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (focused === last || !element.contains(focused))) { event.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener("pagehide", () => close({ restoreFocus: false }));

  sharedPreview = { element, open, close };
  return sharedPreview;
}
