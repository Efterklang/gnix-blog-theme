import { runWhenActivated } from "./main.js";

function initHomeIntroPopovers() {
  const triggers = [...document.querySelectorAll("[data-home-popover]")];
  if (!triggers.length || typeof HTMLElement.prototype.showPopover !== "function") return;

  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  let active = null; // { trigger, card, sheet }
  let openTimer = 0;
  let closeTimer = 0;
  let lastPointerType = "";

  function clearTimers() {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
    openTimer = 0;
    closeTimer = 0;
  }

  function hydrateImages(card) {
    for (const img of card.querySelectorAll("img[data-src]")) {
      if (img.dataset.hydrated) continue;
      img.dataset.hydrated = "true";
      const src = img.dataset.src;
      const frame = img.closest(".home-polaroid__frame");
      img.addEventListener(
        "load",
        async () => {
          try {
            await img.decode();
          } catch {
            // Keep image visible even if decode rejects.
          }
          img.classList.add("is-loaded");
          if (frame) frame.style.backgroundImage = "none";
        },
        { once: true },
      );
      img.src = src;
    }
  }

  function positionCard(trigger, card) {
    const rect = trigger.getBoundingClientRect();
    const preferred = trigger.dataset.homePlacement || "bottom";
    const nav = document.querySelector(".navbar");
    const topSafe = (nav ? nav.getBoundingClientRect().bottom : 56) + 8;
    const pad = 16;
    const gap = 12;

    // Temporarily measure rendered card dimensions once open.
    const width = card.offsetWidth || 392;
    const height = card.offsetHeight || 240;

    const spaceAbove = rect.top - topSafe;
    const spaceBelow = window.innerHeight - rect.bottom - pad;
    let placement = preferred;
    if (preferred === "top" && spaceAbove < height + gap && spaceBelow > spaceAbove) {
      placement = "bottom";
    } else if (preferred === "bottom" && spaceBelow < height + gap && spaceAbove > spaceBelow) {
      placement = "top";
    }

    const left = Math.max(pad, Math.min(window.innerWidth - width - pad, rect.left + rect.width / 2 - width / 2));
    const top =
      placement === "top"
        ? Math.max(topSafe, rect.top - height - gap)
        : Math.min(window.innerHeight - height - pad, rect.bottom + gap);

    card.dataset.placement = placement;
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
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
    card.style.left = "";
    card.style.top = "";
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
      card.style.left = "";
      card.style.top = "";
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

    if (sheet) {
      card.querySelector("[data-home-close]")?.focus({ preventScroll: true });
    }
  }

  function scheduleOpen(trigger) {
    clearTimeout(closeTimer);
    closeTimer = 0;
    if (active?.trigger === trigger && !active.sheet) return;
    clearTimeout(openTimer);
    openTimer = window.setTimeout(() => {
      openTimer = 0;
      openCard(trigger, { sheet: false });
    }, 75);
  }

  function scheduleClose() {
    clearTimeout(openTimer);
    openTimer = 0;
    if (!active || active.sheet) return;
    clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => {
      closeTimer = 0;
      closeCurrent();
    }, 180);
  }

  for (const trigger of triggers) {
    const card = document.getElementById(trigger.dataset.homePopover);
    if (!card) continue;

    trigger.addEventListener(
      "pointerdown",
      (event) => {
        lastPointerType = event.pointerType || "";
      },
      { passive: true },
    );

    trigger.addEventListener(
      "pointerenter",
      (event) => {
        if (!finePointer.matches || event.pointerType === "touch") return;
        scheduleOpen(trigger);
      },
      { passive: true },
    );

    trigger.addEventListener(
      "pointerleave",
      (event) => {
        if (!finePointer.matches || event.pointerType === "touch") return;
        if (event.relatedTarget && card.contains(event.relatedTarget)) return;
        scheduleClose();
      },
      { passive: true },
    );

    trigger.addEventListener("focus", () => {
      if (!finePointer.matches || !trigger.matches(":focus-visible")) return;
      openCard(trigger, { sheet: false });
    });

    trigger.addEventListener("click", (event) => {
      const isTouchLike = lastPointerType === "touch" || lastPointerType === "pen" || !finePointer.matches;
      lastPointerType = "";
      if (!isTouchLike) {
        // Desktop click navigates directly to the destination (e.g. /archives/ or /gallery/locations/qingdao/).
        closeCurrent();
        return;
      }
      event.preventDefault();
      if (active?.card === card && active.sheet) {
        closeCurrent({ restoreFocus: true });
      } else {
        openCard(trigger, { sheet: true });
      }
    });

    card.addEventListener(
      "pointerenter",
      () => {
        clearTimeout(closeTimer);
        closeTimer = 0;
      },
      { passive: true },
    );

    card.addEventListener(
      "pointerleave",
      (event) => {
        if (active?.sheet) return;
        if (event.relatedTarget && trigger.contains(event.relatedTarget)) return;
        scheduleClose();
      },
      { passive: true },
    );

    card.addEventListener("focusout", (event) => {
      if (!active || active.card !== card || active.sheet) return;
      const next = event.relatedTarget;
      if (next && (card.contains(next) || trigger.contains(next))) return;
      closeCurrent();
    });

    // Keep aria-expanded synced when popover="auto" light-dismisses on backdrop tap or Escape.
    card.addEventListener("toggle", (event) => {
      if (event.newState === "closed" && active?.card === card) {
        const prevTrigger = active.trigger;
        active = null;
        prevTrigger.setAttribute("aria-expanded", "false");
        delete card.dataset.sheet;
        delete card.dataset.placement;
        card.setAttribute("popover", "manual");
      }
    });

    card.querySelector("[data-home-close]")?.addEventListener("click", () => {
      closeCurrent({ restoreFocus: true });
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && active) {
      event.preventDefault();
      closeCurrent({ restoreFocus: true });
    }
  });

  document.addEventListener("pointerdown", (event) => {
    if (!active || active.sheet) return;
    if (active.card.contains(event.target) || active.trigger.contains(event.target)) return;
    closeCurrent();
  });

  window.addEventListener(
    "resize",
    () => {
      if (!active) return;
      if (active.sheet) return;
      positionCard(active.trigger, active.card);
    },
    { passive: true },
  );

  window.addEventListener(
    "scroll",
    () => {
      if (active && !active.sheet) positionCard(active.trigger, active.card);
    },
    { passive: true },
  );

  window.addEventListener("pagehide", () => closeCurrent());
}

runWhenActivated(initHomeIntroPopovers);
