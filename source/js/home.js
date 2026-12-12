import { runWhenActivated } from "./main.js";

const FAN_MIN_WIDTH = 560;

function initHomeIntroPopovers() {
  const triggers = [...document.querySelectorAll("[data-home-popover]")];
  if (!triggers.length || typeof HTMLElement.prototype.showPopover !== "function") return;

  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const canUseFan = () => finePointer.matches && innerWidth >= FAN_MIN_WIDTH;
  let active = null, openTimer = 0, closeTimer = 0, lastPointerType = "", sheetLocked = false;
  const trail = [];
  const clearTimers = () => { clearTimeout(openTimer); clearTimeout(closeTimer); openTimer = closeTimer = 0; };

  const trackPointer = (e) => {
    if (e.pointerType === "touch") return;
    trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    while (trail.length > 2 && e.timeStamp - trail[1].t > 120) trail.shift();
  };

  function isAimingAtCard(card) {
    const from = trail[0], to = trail.at(-1);
    if (!card || !from || !to) return false;
    const r = card.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    const placement = card.dataset.placement || "bottom";
    const margin = 18;
    if (placement === "top") {
      if (to.y >= from.y || to.y < r.bottom) return false;
      const reach = (r.bottom - from.y) / (to.y - from.y);
      const hitX = from.x + (to.x - from.x) * reach;
      return hitX >= r.left - margin && hitX <= r.right + margin;
    }
    if (to.y <= from.y || to.y > r.top) return false;
    const reach = (r.top - from.y) / (to.y - from.y);
    const hitX = from.x + (to.x - from.x) * reach;
    return hitX >= r.left - margin && hitX <= r.right + margin;
  }

  function syncActiveDeckCard(card) {
    const deck = card.querySelector(".home-fan__deck");
    const cards = deck ? [...deck.querySelectorAll(".home-fan__card")] : [];
    if (!cards.length) return;
    const deckRect = deck.getBoundingClientRect();
    const center = deckRect.left + deckRect.width / 2;
    let best = cards[0], bestDist = Infinity;
    for (const item of cards) {
      const r = item.getBoundingClientRect();
      const dist = Math.abs(r.left + r.width / 2 - center);
      if (dist < bestDist) { bestDist = dist; best = item; }
    }
    for (const item of cards) {
      if (item === best) item.dataset.active = "true";
      else delete item.dataset.active;
    }
  }

  const isPointInside = (el, x, y) => {
    const r = el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };

  const preventBackdropScroll = (e) => {
    if (!active?.sheet) return;
    const t = e.touches?.[0];
    if (!t || !isPointInside(active.card, t.clientX, t.clientY)) e.preventDefault();
  };

  function setSheetLock(locked) {
    if (sheetLocked === locked) return;
    sheetLocked = locked;
    document.documentElement.classList.toggle("home-sheet-open", locked);
    if (locked) document.addEventListener("touchmove", preventBackdropScroll, { passive: false });
    else document.removeEventListener("touchmove", preventBackdropScroll);
  }

  function hydrateImages(card) {
    for (const img of card.querySelectorAll("img[data-src]")) {
      if (img.dataset.hydrated) continue;
      img.dataset.hydrated = "true";
      const frame = img.closest(".home-polaroid__frame");
      img.addEventListener("load", async () => {
        try { await img.decode(); } catch {}
        img.classList.add("is-loaded");
        if (frame) frame.style.backgroundImage = "none";
      }, { once: true });
      img.src = img.dataset.src;
    }
  }

  function positionCard(trigger, card) {
    const rect = trigger.getBoundingClientRect();
    const preferred = trigger.dataset.homePlacement || "bottom";
    const topSafe = (document.querySelector(".navbar")?.getBoundingClientRect().bottom || 56) + 8;
    const pad = 16, gap = 12, w = card.offsetWidth || 496, h = card.offsetHeight || 264;
    const above = rect.top - topSafe, below = innerHeight - rect.bottom - pad;
    let placement = preferred;
    if (preferred === "top" && above < h + gap && below > above) placement = "bottom";
    else if (preferred === "bottom" && below < h + gap && above > below) placement = "top";
    card.dataset.placement = placement;
    card.style.left = `${Math.round(Math.max(pad, Math.min(innerWidth - w - pad, rect.left + rect.width / 2 - w / 2)))}px`;
    card.style.top = `${Math.round(placement === "top" ? Math.max(topSafe, rect.top - h - gap) : Math.min(innerHeight - h - pad, rect.bottom + gap))}px`;
  }

  function closeCurrent({ restoreFocus = false } = {}) {
    clearTimers();
    if (!active) return;
    const { trigger, card } = active;
    active = null;
    setSheetLock(false);
    trigger.setAttribute("aria-expanded", "false");
    if (card.matches(":popover-open")) card.hidePopover();
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }

  function openCard(trigger, { sheet = false } = {}) {
    const card = document.getElementById(trigger.dataset.homePopover);
    if (!card) return;
    clearTimers();
    if (active && active.card !== card) closeCurrent();
    hydrateImages(card);
    card.classList.remove("is-dragging", "is-dismissing");
    card.style.transform = "";
    card.style.removeProperty("--sheet-backdrop-opacity");
    const nextMode = sheet ? "auto" : "manual";
    if (sheet) {
      card.style.left = card.style.top = "";
      delete card.dataset.placement;
      card.dataset.sheet = "true";
    } else {
      delete card.dataset.sheet;
      card.dataset.placement = trigger.dataset.homePlacement || "bottom";
    }
    if (card.getAttribute("popover") !== nextMode) card.setAttribute("popover", nextMode);
    if (!card.matches(":popover-open")) card.showPopover();
    if (sheet) {
      card.scrollTop = 0;
      card.querySelector(".home-fan__deck")?.scrollTo({ left: 0, behavior: "instant" });
      syncActiveDeckCard(card);
    } else {
      for (const item of card.querySelectorAll(".home-fan__card[data-active]")) delete item.dataset.active;
      positionCard(trigger, card);
    }
    active = { trigger, card, sheet };
    setSheetLock(sheet);
    trigger.setAttribute("aria-expanded", "true");
    if (sheet) card.querySelector("[data-home-close]")?.focus({ preventScroll: true });
  }

  function attachSheetSwipe(card) {
    let drag = null;
    const clearDragStyle = () => {
      card.classList.remove("is-dragging");
      card.style.transform = "";
      card.style.removeProperty("--sheet-backdrop-opacity");
    };
    card.addEventListener("touchstart", (e) => {
      if (!active?.sheet || active.card !== card || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (!isPointInside(card, t.clientX, t.clientY)) return;
      drag = {
        startX: t.clientX,
        startY: t.clientY,
        lastY: t.clientY,
        lastTime: e.timeStamp,
        velocity: 0,
        locked: false,
        scrollAtTop: card.scrollTop <= 0,
      };
    }, { passive: true });
    card.addEventListener("touchmove", (e) => {
      if (!drag || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - drag.startX;
      const dy = t.clientY - drag.startY;
      if (!drag.locked) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (!drag.scrollAtTop || dy <= 0 || Math.abs(dx) >= Math.abs(dy)) {
          drag = null;
          return;
        }
        drag.locked = true;
        card.classList.add("is-dragging");
      }
      e.preventDefault();
      const dt = Math.max(1, e.timeStamp - drag.lastTime);
      drag.velocity = (t.clientY - drag.lastY) / dt;
      drag.lastY = t.clientY;
      drag.lastTime = e.timeStamp;
      const offset = Math.max(0, dy);
      card.style.transform = `translate3d(0, ${offset}px, 0)`;
      const progress = Math.max(0, 1 - offset / Math.max(180, card.offsetHeight * 1.15));
      card.style.setProperty("--sheet-backdrop-opacity", String(progress));
    }, { passive: false });
    const finishDrag = (cancelled) => {
      if (!drag) return;
      const { locked, lastY, startY, velocity } = drag;
      drag = null;
      if (!locked) return;
      const dy = Math.max(0, lastY - startY);
      const dismissThreshold = Math.min(110, card.offsetHeight * 0.3);
      if (!cancelled && (dy > dismissThreshold || (dy > 24 && velocity > 0.45))) {
        card.classList.add("is-dismissing");
        clearDragStyle();
        closeCurrent();
        return;
      }
      clearDragStyle();
    };
    card.addEventListener("touchend", () => finishDrag(false), { passive: true });
    card.addEventListener("touchcancel", () => finishDrag(true), { passive: true });
  }

  const scheduleOpen = (trigger) => {
    clearTimeout(closeTimer); closeTimer = 0;
    if (active?.trigger === trigger && !active.sheet) return;
    clearTimeout(openTimer);
    openTimer = setTimeout(() => { openTimer = 0; openCard(trigger); }, 75);
  };
  const scheduleClose = (delay = 180) => {
    clearTimeout(openTimer); openTimer = 0;
    if (!active || active.sheet) return;
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => { closeTimer = 0; closeCurrent(); }, delay);
  };

  for (const trigger of triggers) {
    const card = document.getElementById(trigger.dataset.homePopover);
    if (!card) continue;
    attachSheetSwipe(card);
    const deck = card.querySelector(".home-fan__deck");
    let deckFrame = 0;
    deck?.addEventListener("scroll", () => {
      if (!active?.sheet || active.card !== card || deckFrame) return;
      deckFrame = requestAnimationFrame(() => { deckFrame = 0; syncActiveDeckCard(card); });
    }, { passive: true });
    trigger.addEventListener("pointerdown", (e) => { lastPointerType = e.pointerType || ""; }, { passive: true });
    trigger.addEventListener("pointerenter", (e) => { trackPointer(e); if (canUseFan() && e.pointerType !== "touch") scheduleOpen(trigger); }, { passive: true });
    trigger.addEventListener("pointerleave", (e) => {
      trackPointer(e);
      if (finePointer.matches && e.pointerType !== "touch" && !(e.relatedTarget && card.contains(e.relatedTarget))) {
        scheduleClose(isAimingAtCard(card) ? 320 : 180);
      }
    }, { passive: true });
    trigger.addEventListener("focus", () => { if (canUseFan() && trigger.matches(":focus-visible")) openCard(trigger); });
    trigger.addEventListener("click", (e) => {
      const useSheet = lastPointerType === "touch" || lastPointerType === "pen" || !canUseFan();
      lastPointerType = "";
      if (!useSheet) return closeCurrent();
      e.preventDefault();
      if (active?.card === card && active.sheet) closeCurrent({ restoreFocus: true });
      else openCard(trigger, { sheet: true });
    });
    card.addEventListener("pointerenter", () => { clearTimeout(closeTimer); closeTimer = 0; }, { passive: true });
    card.addEventListener("pointerleave", (e) => { if (!active?.sheet && !(e.relatedTarget && trigger.contains(e.relatedTarget))) scheduleClose(); }, { passive: true });
    card.addEventListener("focusout", (e) => { if (active?.card === card && !active.sheet && !(e.relatedTarget && (card.contains(e.relatedTarget) || trigger.contains(e.relatedTarget)))) closeCurrent(); });
    card.addEventListener("toggle", (e) => {
      if (e.newState === "closed" && active?.card === card) {
        const prev = active.trigger;
        active = null;
        setSheetLock(false);
        prev.setAttribute("aria-expanded", "false");
      }
    });
    card.querySelector("[data-home-close]")?.addEventListener("click", () => closeCurrent({ restoreFocus: true }));
  }

  document.addEventListener("pointermove", (e) => {
    if (!active || active.sheet) return;
    trackPointer(e);
    if (!closeTimer) return;
    if (active.card.contains(e.target) || active.trigger.contains(e.target)) {
      clearTimeout(closeTimer);
      closeTimer = 0;
    } else if (isAimingAtCard(active.card)) {
      scheduleClose(260);
    }
  }, { passive: true });

  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && active) { e.preventDefault(); closeCurrent({ restoreFocus: true }); } });
  document.addEventListener("pointerdown", (e) => { if (active && !active.sheet && !active.card.contains(e.target) && !active.trigger.contains(e.target)) closeCurrent(); });
  window.addEventListener("resize", () => {
    if (!active || active.sheet) return;
    if (!canUseFan()) closeCurrent();
    else positionCard(active.trigger, active.card);
  }, { passive: true });
  window.addEventListener("scroll", () => { if (active && !active.sheet) positionCard(active.trigger, active.card); }, { passive: true });
  window.addEventListener("pagehide", () => closeCurrent());
}

runWhenActivated(initHomeIntroPopovers);
