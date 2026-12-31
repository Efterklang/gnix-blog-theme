let galleryPreviewsInitialized = false;

function initGalleryPreviews() {
  if (galleryPreviewsInitialized || !document.querySelector("[data-gallery-preview]")) return;
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const preview = document.createElement("div");
  if (typeof preview.showPopover !== "function") return;
  galleryPreviewsInitialized = true;
  preview.className = "gallery-link-preview";
  preview.setAttribute("popover", "manual");
  preview.setAttribute("role", "group");
  document.body.append(preview);
  let timer = 0;
  let closeTimer = 0;
  let scrollTimer = 0;
  let active = null;
  let dismissed = null;
  let renderKey = null;

  function cancelClose() {
    clearTimeout(closeTimer);
  }
  function close() {
    clearTimeout(timer);
    cancelClose();
    clearTimeout(scrollTimer);
    active = null;
    if (preview.matches(":popover-open")) preview.hidePopover();
  }
  function contains(target) {
    return target instanceof Node && Boolean(active?.contains(target) || preview.contains(target));
  }
  function scheduleClose() {
    cancelClose();
    if (!active) return;
    if (!preview.matches(":popover-open")) { close(); return; }
    closeTimer = setTimeout(() => {
      if (!active?.matches(":hover, :focus-visible") && !preview.matches(":hover, :focus-within")) close();
    }, 220);
  }
  function position() {
    if (!active) return;
    const rect = active.getBoundingClientRect();
    const { width, height } = preview.getBoundingClientRect();
    const above = rect.top > height + 12;
    preview.dataset.placement = above ? "top" : "bottom";
    preview.style.left = `${Math.max(12, Math.min(innerWidth - width - 12, rect.left + rect.width / 2 - width / 2))}px`;
    preview.style.top = `${Math.max(12, Math.min(innerHeight - height - 12, above ? rect.top - height - 8 : rect.bottom + 8))}px`;
  }
  function open(link, keyboard) {
    if (link === dismissed) return;
    cancelClose();
    if (active === link && (preview.matches(":popover-open") || !keyboard)) return;
    close();
    active = link;
    const show = () => {
      if (active !== link || !link.isConnected) return;
      const rawPreview = link.dataset.galleryPreview;
      const destination = link.href;
      const label = link.textContent.replace(/↗\s*$/, "").trim();
      const key = JSON.stringify([rawPreview, destination, label]);
      let sources;
      try { sources = JSON.parse(rawPreview); } catch { close(); return; }
      if (!Array.isArray(sources) || !sources.length) { close(); return; }
      if (renderKey !== key) {
        const cards = sources.slice(0, 3).map((item, index) => {
          const source = typeof item === "string" ? { src: item } : item;
          const card = document.createElement("a");
          card.className = "gallery-link-preview-card";
          card.href = destination;
          card.style.setProperty("--slot", String(index));
          const frame = document.createElement("span");
          frame.className = "gallery-link-preview-frame";
          if (source.placeholder) frame.style.backgroundImage = `url('${source.placeholder}')`;
          const image = new Image();
          image.alt = "";
          image.decoding = "async";
          const removeFailedImage = () => {
            image.remove();
            if (preview.contains(card)) renderKey = null;
          };
          image.onload = async () => {
            try { await image.decode(); } catch { removeFailedImage(); return; }
            image.classList.add("is-loaded");
            frame.style.backgroundImage = "none";
          };
          image.onerror = removeFailedImage;
          image.src = source.src;
          frame.append(image);
          const caption = document.createElement("span");
          caption.className = "gallery-link-preview-caption";
          const title = document.createElement("span");
          title.className = "gallery-link-preview-title text-base";
          title.textContent = source.title || label;
          caption.append(title);
          if (source.date) {
            const date = document.createElement("time");
            date.className = "gallery-link-preview-date text-xs";
            date.dateTime = source.date;
            date.textContent = source.date;
            caption.append(date);
          }
          card.append(frame, caption);
          return card;
        });
        preview.replaceChildren(...cards);
        preview.dataset.count = String(cards.length);
        renderKey = key;
      }
      preview.dataset.keyboard = String(keyboard);
      preview.setAttribute("aria-label", label);
      preview.showPopover();
      position();
    };
    if (keyboard) show();
    else timer = setTimeout(show, 140);
  }
  document.addEventListener("pointerover", (event) => {
    const link = event.target.closest("[data-gallery-preview]");
    if (fine.matches && event.pointerType !== "touch" && link) open(link, false);
  }, { passive: true });
  document.addEventListener("pointermove", (event) => {
    const link = event.target.closest("[data-gallery-preview]");
    if (fine.matches && event.pointerType !== "touch" && link && active !== link) open(link, false);
  }, { passive: true });
  preview.addEventListener("pointerenter", cancelClose, { passive: true });
  preview.addEventListener("pointerleave", scheduleClose, { passive: true });
  document.addEventListener("pointerout", (event) => {
    if (dismissed?.contains(event.target) && !dismissed.contains(event.relatedTarget)) dismissed = null;
    if (contains(event.target) && !contains(event.relatedTarget)) scheduleClose();
  }, { passive: true });
  document.addEventListener("focusin", (event) => {
    const link = event.target.closest("[data-gallery-preview]");
    if (link?.matches(":focus-visible")) open(link, true);
    else if (preview.contains(event.target)) cancelClose();
  });
  document.addEventListener("focusout", (event) => {
    if (dismissed?.contains(event.target)) dismissed = null;
    if (contains(event.target) && !contains(event.relatedTarget)) scheduleClose();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      const trigger = active;
      const restoreFocus = preview.contains(document.activeElement);
      dismissed = trigger;
      close();
      if (restoreFocus) trigger?.focus({ preventScroll: true });
    } else if (event.key === "Tab" && active && preview.matches(":popover-open")) {
      const cards = [...preview.querySelectorAll("a")];
      const focused = document.activeElement;
      if (!event.shiftKey && focused === active) {
        event.preventDefault();
        cards[0]?.focus({ preventScroll: true });
      } else if (event.shiftKey && focused === cards[0]) {
        event.preventDefault();
        active.focus({ preventScroll: true });
      } else if (!event.shiftKey && focused === cards.at(-1)) {
        const trigger = active;
        dismissed = trigger;
        close();
        trigger.focus({ preventScroll: true });
      }
    }
  });
  document.addEventListener("click", (event) => { if (!preview.contains(event.target)) close(); });
  window.addEventListener("scroll", () => {
    close();
    scrollTimer = setTimeout(() => {
      const hovered = fine.matches && document.querySelector("[data-gallery-preview]:hover");
      const focused = document.activeElement?.matches("[data-gallery-preview]:focus-visible") && document.activeElement;
      if (hovered || focused) open(hovered || focused, Boolean(focused));
    }, 100);
  }, { passive: true });
  window.addEventListener("resize", close, { passive: true });
  window.addEventListener("pagehide", close);
}

(window.__gnixPrerender?.runWhenActivated || ((callback) => callback()))(initGalleryPreviews);
document.addEventListener("gnix:decrypted-content-ready", initGalleryPreviews);
