// Shared paper-card UI for revisits, footnotes and wiki-link previews.
// Consumers retain their own hover/click, navigation and content-loading policies.
const surfaces = new WeakMap();
const lockedSheets = new Set();
const CLOSE_ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

/** Create a card with optional title and a body that accepts text or rendered nodes. */
export function createAnnotationCard() {
  const element = document.createElement("span");
  element.className = "annotation-card";
  const title = document.createElement("span");
  title.className = "annotation-card__title";
  title.hidden = true;
  const body = document.createElement("span");
  body.className = "annotation-card__body";
  element.append(title, body);
  return { element, title, body };
}

/**
 * Enhance existing rendered markup without cloning its links or formatting.
 * @param {HTMLElement} element
 * @param {{variant?: "note" | "preview", sheetTitle?: string, closeLabel?: string, onClose?: () => void}} options
 */
export function prepareAnnotationPopover(element, {
  variant = "note",
  sheetTitle = "",
  closeLabel = document.documentElement.lang.toLowerCase().startsWith("zh") ? "关闭弹层" : "Close popup",
  onClose = () => {},
} = {}) {
  let surface = surfaces.get(element);
  if (!surface) {
    element.classList.add("annotation-popover");
    let list = element.querySelector(":scope > .annotation-popover__list");
    if (!list) {
      const card = createAnnotationCard();
      card.body.append(...element.childNodes);
      list = document.createElement("span");
      list.className = "annotation-popover__list";
      list.append(card.element);
      element.append(list);
    }
    list.tabIndex = -1;

    const head = document.createElement("span");
    head.className = "annotation-popover__sheet-head";
    const heading = document.createElement("span");
    heading.className = "annotation-popover__sheet-title text-base";
    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "annotation-popover__close";
    closeButton.innerHTML = CLOSE_ICON;
    head.append(heading, closeButton);
    element.prepend(head);

    surface = { element, list, heading, closeButton, onClose };
    surfaces.set(element, surface);
    element.addEventListener("click", (event) => {
      if (!closeButton.contains(event.target) && !(element.dataset.sheet === "true" && event.target === element)) return;
      event.preventDefault();
      surface.onClose();
    });
    element.addEventListener("scroll", (event) => {
      if (element.dataset.sheet === "true" && event.target === list) syncAnnotationDeck(element);
    }, { capture: true, passive: true });
  }
  element.dataset.variant = variant;
  surface.heading.textContent = sheetTitle;
  surface.heading.hidden = !sheetTitle;
  surface.closeButton.setAttribute("aria-label", closeLabel);
  surface.onClose = onClose;
  return surface;
}

/** Create a single-card popover; callers append it and fill the returned title/body. */
export function createAnnotationPopover({ id, className = "", role = "tooltip", ...options } = {}) {
  const element = document.createElement("div");
  if (id) element.id = id;
  element.className = className;
  element.setAttribute("popover", "manual");
  element.setAttribute("role", role);
  const surface = prepareAnnotationPopover(element, options);
  const card = surface.list.querySelector(".annotation-card");
  return {
    ...surface,
    card,
    title: card.querySelector(".annotation-card__title"),
    body: card.querySelector(".annotation-card__body"),
  };
}

function syncAnnotationDeck(element) {
  const list = element.querySelector(".annotation-popover__list");
  const cards = [...list.querySelectorAll(":scope > .annotation-card")];
  const rect = list.getBoundingClientRect();
  const center = rect.left + rect.width / 2;
  let active = cards[0], distance = Infinity;
  for (const card of cards) {
    const bounds = card.getBoundingClientRect();
    const next = Math.abs(bounds.left + bounds.width / 2 - center);
    if (next < distance) { active = card; distance = next; }
  }
  for (const card of cards) {
    if (card === active) card.dataset.active = "true";
    else delete card.dataset.active;
  }
}

/** Position a visible popover. False means the anchor is gone/outside the viewport. */
export function positionAnnotationPopover(element, anchor, { preferredPlacement = "bottom" } = {}) {
  if (!anchor?.isConnected || !element.matches(":popover-open")) return false;
  const list = element.querySelector(".annotation-popover__list");
  const cards = [...list.querySelectorAll(":scope > .annotation-card")];
  if (!cards.length) return false;
  for (const property of ["left", "top", "max-width", "max-height", "--annotation-space"]) element.style.removeProperty(property);
  element.style.setProperty("--annotation-count", cards.length);
  element.style.setProperty("--annotation-fan-step", cards.length === 3 ? "10.375rem" : "11.5rem");

  if (element.dataset.sheet === "true") {
    list.tabIndex = list.scrollWidth > list.clientWidth ? 0 : -1;
    syncAnnotationDeck(element);
  } else {
    const rect = anchor.getBoundingClientRect();
    const viewport = window.visualViewport;
    const margin = 20, gap = 12;
    const minLeft = (viewport?.offsetLeft || 0) + margin;
    const viewportTop = viewport?.offsetTop || 0;
    const minTop = Math.max(viewportTop + margin, (document.querySelector(".navbar")?.getBoundingClientRect().bottom || 0) + 8);
    const maxRight = minLeft + (viewport?.width || document.documentElement.clientWidth) - margin * 2;
    const maxBottom = viewportTop + (viewport?.height || window.innerHeight) - margin;
    if (rect.bottom < minTop || rect.top > maxBottom || rect.right < minLeft || rect.left > maxRight || maxRight <= minLeft) return false;

    element.style.maxWidth = `${maxRight - minLeft}px`;
    const above = Math.max(0, rect.top - minTop - gap);
    const below = Math.max(0, maxBottom - rect.bottom - gap);
    const placeBelow = preferredPlacement === "top"
      ? !(element.offsetHeight <= above || above >= below)
      : below >= element.offsetHeight || below >= above;
    element.dataset.placement = placeBelow ? "bottom" : "top";
    element.style.setProperty("--annotation-space", `${placeBelow ? below : above}px`);
    const style = getComputedStyle(list);
    const padding = parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd);
    const step = cards.length > 1 ? Math.max(0, (list.clientWidth - padding - cards[0].offsetWidth) / (cards.length - 1)) : 0;
    const angles = cards.length === 2 ? [-3.5, 3] : [-5, -1, 4.8];
    cards.forEach((card, index) => {
      card.style.setProperty("--slot", index);
      card.style.setProperty("--annotation-x", `${(index - (cards.length - 1) / 2) * step}px`);
      card.style.setProperty("--annotation-y", `${cards.length === 1 ? 0 : cards.length === 2 ? (index === 0 ? 6 : 4) : (index === 1 ? 0 : index === 0 ? 12 : 14)}px`);
      card.style.setProperty("--annotation-angle", `${cards.length === 1 ? -1 : angles[index]}deg`);
      card.style.setProperty("--annotation-layer", cards.length === 3 ? [1, 3, 2][index] : index + 1);
    });
    list.tabIndex = -1;
    const left = Math.max(minLeft, Math.min(rect.left + rect.width / 2 - element.offsetWidth / 2, maxRight - element.offsetWidth));
    const top = placeBelow ? rect.bottom + gap : rect.top - gap - element.offsetHeight;
    element.style.left = `${Math.round(left)}px`;
    element.style.top = `${Math.round(Math.max(minTop, Math.min(top, maxBottom - element.offsetHeight)))}px`;
  }
  for (const card of cards) {
    const body = card.querySelector(".annotation-card__body");
    if (body) body.tabIndex = element.dataset.variant !== "preview" && body.scrollHeight > body.clientHeight ? 0 : -1;
    card.tabIndex = cards.length > 1 ? 0 : -1;
  }
  return true;
}

function preventSheetBackdropScroll(event) {
  for (const sheet of lockedSheets) {
    if (sheet.contains(event.target) && event.target !== sheet) return;
  }
  event.preventDefault();
}

/** Lock only while a shared sheet is open; closing another popover cannot unlock it. */
export function setAnnotationSheetLock(element, locked) {
  if (!element) return;
  const wasLocked = lockedSheets.size > 0;
  if (locked) lockedSheets.add(element);
  else lockedSheets.delete(element);
  const isLocked = lockedSheets.size > 0;
  document.documentElement.classList.toggle("annotation-sheet-open", isLocked);
  if (isLocked === wasLocked) return;
  if (isLocked) document.addEventListener("touchmove", preventSheetBackdropScroll, { passive: false });
  else document.removeEventListener("touchmove", preventSheetBackdropScroll);
}
