import { runWhenActivated } from "./main.js";

function initHomeIntroPopovers() {
  const triggers = [...document.querySelectorAll("[data-home-popover]")];
  if (!triggers.length || typeof HTMLElement.prototype.showPopover !== "function") return;

  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  let active = null, openTimer = 0, closeTimer = 0, lastPointerType = "";
  const clearTimers = () => { clearTimeout(openTimer); clearTimeout(closeTimer); openTimer = closeTimer = 0; };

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
    const pad = 16, gap = 12, w = card.offsetWidth || 384, h = card.offsetHeight || 234;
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
    trigger.setAttribute("aria-expanded", "false");
    if (card.matches(":popover-open")) card.hidePopover();
    delete card.dataset.sheet;
    delete card.dataset.placement;
    card.style.left = card.style.top = "";
    card.setAttribute("popover", "manual");
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }

  function openCard(trigger, { sheet = false } = {}) {
    const card = document.getElementById(trigger.dataset.homePopover);
    if (!card) return;
    clearTimers();
    if (active && active.card !== card) closeCurrent();
    hydrateImages(card);
    if (sheet) {
      card.style.left = card.style.top = "";
      delete card.dataset.placement;
      card.dataset.sheet = "true";
      card.setAttribute("popover", "auto");
    } else {
      delete card.dataset.sheet;
      card.setAttribute("popover", "manual");
    }
    if (!card.matches(":popover-open")) card.showPopover();
    if (!sheet) positionCard(trigger, card);
    active = { trigger, card, sheet };
    trigger.setAttribute("aria-expanded", "true");
    if (sheet) card.querySelector("[data-home-close]")?.focus({ preventScroll: true });
  }

  const scheduleOpen = (trigger) => {
    clearTimeout(closeTimer); closeTimer = 0;
    if (active?.trigger === trigger && !active.sheet) return;
    clearTimeout(openTimer);
    openTimer = setTimeout(() => { openTimer = 0; openCard(trigger); }, 75);
  };
  const scheduleClose = () => {
    clearTimeout(openTimer); openTimer = 0;
    if (!active || active.sheet) return;
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => { closeTimer = 0; closeCurrent(); }, 180);
  };

  for (const trigger of triggers) {
    const card = document.getElementById(trigger.dataset.homePopover);
    if (!card) continue;
    trigger.addEventListener("pointerdown", (e) => { lastPointerType = e.pointerType || ""; }, { passive: true });
    trigger.addEventListener("pointerenter", (e) => { if (finePointer.matches && e.pointerType !== "touch") scheduleOpen(trigger); }, { passive: true });
    trigger.addEventListener("pointerleave", (e) => { if (finePointer.matches && e.pointerType !== "touch" && !(e.relatedTarget && card.contains(e.relatedTarget))) scheduleClose(); }, { passive: true });
    trigger.addEventListener("focus", () => { if (finePointer.matches && trigger.matches(":focus-visible")) openCard(trigger); });
    trigger.addEventListener("click", (e) => {
      const touchLike = lastPointerType === "touch" || lastPointerType === "pen" || !finePointer.matches;
      lastPointerType = "";
      if (!touchLike) return closeCurrent();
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
        prev.setAttribute("aria-expanded", "false");
        delete card.dataset.sheet; delete card.dataset.placement;
        card.setAttribute("popover", "manual");
      }
    });
    card.querySelector("[data-home-close]")?.addEventListener("click", () => closeCurrent({ restoreFocus: true }));
  }

  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && active) { e.preventDefault(); closeCurrent({ restoreFocus: true }); } });
  document.addEventListener("pointerdown", (e) => { if (active && !active.sheet && !active.card.contains(e.target) && !active.trigger.contains(e.target)) closeCurrent(); });
  window.addEventListener("resize", () => { if (active && !active.sheet) positionCard(active.trigger, active.card); }, { passive: true });
  window.addEventListener("scroll", () => { if (active && !active.sheet) positionCard(active.trigger, active.card); }, { passive: true });
  window.addEventListener("pagehide", () => closeCurrent());
}

runWhenActivated(initHomeIntroPopovers);
