import { runWhenActivated } from "./main.js";

runWhenActivated(() => {
  const opening = document.querySelector(".article--post > .article-opening");
  const content = document.getElementById("article-content");
  if (!opening || !content) return;
  const previous = opening.querySelector('a[rel="prev"]');
  const next = opening.querySelector('a[rel="next"]');
  let openingVisible = true;

  // Vertical scrolling stays native; adjacent articles are reached only by links.
  const observer = new IntersectionObserver(([entry]) => {
    openingVisible = entry.isIntersecting && entry.intersectionRatio >= 0.6;
  }, { threshold: [0, 0.6] });
  observer.observe(opening);
  document.addEventListener("keydown", (event) => {
    if (!openingVisible || document.querySelector(":popover-open, dialog[open]") || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.target.closest("a, button, input, textarea, select, [contenteditable]")) return;
    if (!["ArrowDown", "PageDown", " "].includes(event.key)) return;
    event.preventDefault();
    document.dispatchEvent(new Event("gnix:article-reading"));
    content.scrollIntoView({ block: "start", behavior: "instant" });
    history.replaceState(null, "", "#article-content");
  });

  const connection = navigator.connection;
  if (!connection?.saveData && !/2g/.test(connection?.effectiveType || "")) {
    const warmed = new Set();
    const warm = (link) => {
      if (!link || warmed.has(link.href) || new URL(link.href).origin !== location.origin) return;
      warmed.add(link.href);
      const preload = document.createElement("link");
      preload.rel = "prefetch";
      preload.as = "document";
      preload.href = link.href;
      preload.fetchPriority = "low";
      document.head.append(preload);
    };
    [previous, next].forEach((link) => {
      link?.addEventListener("pointerenter", () => warm(link), { once: true, passive: true });
      link?.addEventListener("focus", () => warm(link), { once: true });
    });
    const schedule = () => {
      const task = () => [previous, next].forEach(warm);
      if (typeof requestIdleCallback === "function") requestIdleCallback(task, { timeout: 1500 });
      else setTimeout(task, 250);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
  }
});
