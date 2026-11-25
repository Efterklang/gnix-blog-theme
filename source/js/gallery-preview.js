function initGalleryPreviews() {
  if (!document.querySelector("[data-gallery-preview]")) return;
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const preview = document.createElement("div");
  if (typeof preview.showPopover !== "function") return;
  preview.className = "gallery-link-preview";
  preview.setAttribute("popover", "manual");
  preview.setAttribute("aria-hidden", "true");
  document.body.append(preview);
  let timer = 0;
  let scrollTimer = 0;
  let active = null;

  function close() {
    clearTimeout(timer);
    clearTimeout(scrollTimer);
    active = null;
    if (preview.matches(":popover-open")) preview.hidePopover();
  }
  function position() {
    if (!active) return;
    const rect = active.getBoundingClientRect();
    const width = 208;
    const height = 166;
    const above = rect.top > height + 12;
    preview.style.left = `${Math.max(12, Math.min(innerWidth - width - 12, rect.left + rect.width / 2 - width / 2))}px`;
    preview.style.top = `${Math.max(12, Math.min(innerHeight - height - 12, above ? rect.top - height - 8 : rect.bottom + 8))}px`;
  }
  function open(link, keyboard) {
    if (active === link) return;
    close();
    active = link;
    const show = () => {
      if (active !== link || !link.isConnected) return;
      let sources;
      try { sources = JSON.parse(link.dataset.galleryPreview); } catch { close(); return; }
      const cards = sources.slice(0, 2).map((item) => {
        const source = typeof item === "string" ? { src: item } : item;
        const card = document.createElement("div");
        card.className = "gallery-link-preview-card";
        if (source.placeholder) card.style.backgroundImage = `url('${source.placeholder}')`;
        const image = new Image();
        image.alt = "";
        image.decoding = "async";
        image.onload = async () => {
          try { await image.decode(); } catch { return; }
          card.style.backgroundImage = "none";
        };
        image.src = source.src;
        card.append(image);
        return card;
      });
      preview.replaceChildren(...cards);
      position();
      preview.showPopover();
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
  document.addEventListener("pointerout", (event) => {
    if (active && event.target.closest("[data-gallery-preview]") === active && !active.contains(event.relatedTarget)) close();
  }, { passive: true });
  document.addEventListener("focusin", (event) => {
    const link = event.target.closest("[data-gallery-preview]");
    if (link?.matches(":focus-visible")) open(link, true);
  });
  document.addEventListener("focusout", (event) => { if (event.target === active) close(); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
  document.addEventListener("click", close);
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
