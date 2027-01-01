import { getFullscreenPreview } from "./components/fullscreen-preview.js";

let galleryPreviewsInitialized = false;

// Homepage Qingdao and article gallery references supply the same photograph data.
function initGalleryPreviews() {
  const links = document.querySelectorAll("a[data-gallery-preview]");
  if (!links.length || typeof HTMLElement.prototype.showPopover !== "function") return;
  for (const link of links) {
    link.setAttribute("aria-haspopup", "dialog");
    link.setAttribute("aria-controls", "fullscreen-preview");
    if (!link.hasAttribute("aria-expanded")) link.setAttribute("aria-expanded", "false");
  }
  if (galleryPreviewsInitialized) return;
  galleryPreviewsInitialized = true;

  const preview = getFullscreenPreview();
  const deck = document.createElement("div");
  deck.className = "fullscreen-preview__deck";
  const more = document.createElement("a");
  more.className = "fullscreen-preview__more text-sm";
  more.textContent = "View in Gallery";
  let renderKey = null;

  function renderPhoto(source, destination, label) {
    const card = document.createElement("a");
    card.className = "fullscreen-preview__item gallery-link-preview-card";
    card.href = destination;
    const frame = document.createElement("span");
    frame.className = "gallery-link-preview-frame";
    const width = Number(source.width), height = Number(source.height);
    if (Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0) {
      frame.style.setProperty("--gallery-preview-photo-ratio", String(width >= height ? 3 / 2 : 2 / 3));
    }
    if (source.placeholder) frame.style.backgroundImage = `url('${source.placeholder}')`;
    const image = new Image();
    image.alt = "";
    image.decoding = "async";
    const removeFailedImage = () => {
      image.remove();
      if (deck.contains(card)) renderKey = null;
    };
    image.onload = async () => {
      try { await image.decode(); } catch { removeFailedImage(); return; }
      frame.style.setProperty("--gallery-preview-photo-ratio", String(image.naturalWidth >= image.naturalHeight ? 3 / 2 : 2 / 3));
      image.classList.add("is-loaded");
      frame.style.backgroundImage = "none";
    };
    image.onerror = removeFailedImage;
    image.src = source.src;
    frame.append(image);
    const title = document.createElement("span");
    title.className = "gallery-link-preview-title text-base";
    title.textContent = source.title || label;
    card.append(frame, title);
    if (source.date) {
      const date = document.createElement("span");
      date.className = "gallery-link-preview-date text-xs";
      date.textContent = source.date;
      card.append(date);
    }
    return card;
  }

  function open(link, keyboard) {
    let sources;
    try { sources = JSON.parse(link.dataset.galleryPreview); } catch { return false; }
    if (!Array.isArray(sources)) return false;
    sources = sources.map((source) => typeof source === "string" ? { src: source } : source)
      .filter((source) => source && typeof source.src === "string" && source.src.trim()).slice(0, 3);
    if (!sources.length) return false;
    const destination = link.href;
    const label = link.textContent.trim();
    const key = JSON.stringify([sources, destination, label]);
    if (renderKey !== key) {
      deck.replaceChildren(...sources.map((source) => renderPhoto(source, destination, label)));
      more.href = destination;
      renderKey = key;
    }
    preview.open({ trigger: link, label: label || "Gallery photographs", keyboard, kind: "gallery", content: [deck, more], itemCount: sources.length });
    return true;
  }

  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-gallery-preview]");
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (open(link, event.detail === 0)) event.preventDefault();
  });
}

(window.__gnixPrerender?.runWhenActivated || ((callback) => callback()))(initGalleryPreviews);
document.addEventListener("gnix:decrypted-content-ready", initGalleryPreviews);
