// Keep the current/focused preview fully visible in the small-screen link rail.
const nav = document.querySelector(".labs-nav");

if (nav) {
  const reveal = (link) => {
    if (!link || nav.scrollWidth <= nav.clientWidth) return;
    const bounds = nav.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    const left = item.left < bounds.left ? item.left - bounds.left : item.right > bounds.right ? item.right - bounds.right : 0;
    if (left) nav.scrollBy({ left, behavior: "instant" });
  };
  nav.addEventListener("focusin", (event) => {
    if (event.target instanceof Element) reveal(event.target.closest("a"));
  });
  const activeLink = nav.querySelector('[aria-current="page"]');
  reveal(activeLink);
  window.addEventListener("resize", () => reveal(nav.contains(document.activeElement) ? document.activeElement.closest("a") : activeLink), { passive: true });
}
