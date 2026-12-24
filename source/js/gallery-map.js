import { matchesGalleryFilters, parseGalleryFilters } from "./gallery-filters.js";
import { createImageQueue } from "./gallery-image-queue.js";
import { createFrameLoop, createVelocityTracker, project, reducedMotion, rubberband, stepSpring } from "./gallery-spring.js";
import { createGalleryViewer } from "./gallery-viewer.js";
import { getNavbarBreadcrumb, loadScriptOnce, runWhenActivated } from "./main.js";

const LIGHT_STYLE = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";
const DARK_STYLE = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";
const CLUSTER_PREVIEW_LIMIT = 6;
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const isDarkTheme = () => getComputedStyle(document.documentElement).colorScheme.includes("dark");
const formatCoords = (lat, lng) => `${Math.abs(lat).toFixed(4)}°${lat >= 0 ? "N" : "S"}, ${Math.abs(lng).toFixed(4)}°${lng >= 0 ? "E" : "W"}`;

function formatPrettyDate(iso) {
  const [y, m, d] = String(iso || "").split("-");
  const mi = Number(m) - 1;
  if (!y || mi < 0 || mi > 11) return iso || "";
  return d ? `${SHORT_MONTHS[mi]} ${Number(d)}, ${y}` : `${SHORT_MONTHS[mi]} ${y}`;
}

function projectMercator(lng, lat) {
  const sin = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return { wx: (lng + 180) / 360, wy: 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI) };
}

function boundsOf(photos) {
  let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
  for (const p of photos) {
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
  }
  return { minLng, maxLng, minLat, maxLat };
}

function clusterPhotos(photos, zoom) {
  if (!photos.length) return [];
  const r = (zoom >= 15.5 ? 16 : 54) / (512 * 2 ** zoom), r2 = r * r;
  const visited = new Uint8Array(photos.length);
  const clusters = [];
  for (let i = 0; i < photos.length; i += 1) {
    if (visited[i]) continue;
    visited[i] = 1;
    const seed = photos[i], group = [seed];
    let sumLng = seed.lng, sumLat = seed.lat;
    for (let j = i + 1; j < photos.length; j += 1) {
      if (visited[j]) continue;
      const o = photos[j], dx = seed.wx - o.wx, dy = seed.wy - o.wy;
      if (dx * dx + dy * dy <= r2) { visited[j] = 1; group.push(o); sumLng += o.lng; sumLat += o.lat; }
    }
    clusters.push({ lng: sumLng / group.length, lat: sumLat / group.length, photos: group, cover: group[0] });
  }
  return clusters;
}

function initGalleryMap() {
  const container = document.querySelector("[data-gallery-map]");
  if (!container) return;

  const canvas = container.querySelector("[data-gallery-map-canvas]");
  const statusEl = container.querySelector("[data-gallery-map-status]");
  const badgeEl = container.querySelector("[data-map-badge]");
  const badgeText = container.querySelector("[data-map-badge-text]");
  const panel = container.querySelector("[data-gallery-map-panel]");
  const panelTitle = container.querySelector("[data-map-panel-title]");
  const panelSub = container.querySelector("[data-map-panel-sub]");
  const panelBody = container.querySelector("[data-map-panel-body]");
  const panelClose = container.querySelector("[data-map-panel-close]");
  const countEl = document.querySelector("[data-gallery-count]");
  const albumBase = container.dataset.albumBase || "/gallery/";
  const breadcrumb = getNavbarBreadcrumb();

  const loadedUrls = new Set();
  const viewer = createGalleryViewer(document.querySelector("[data-gallery-viewer]"), { onClose: () => thumbQueue.resume() });
  const thumbQueue = createImageQueue({
    isPaused: () => Boolean(viewer?.isOpen()),
    canStart: (img) => img.isConnected && Boolean(img.dataset.src),
    load: async (img) => {
      const src = img.dataset.src;
      if (!src) return;
      delete img.dataset.src;
      await new Promise((r) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); img.src = src; if (img.complete && img.naturalWidth > 1) r(); });
      try { if (img.naturalWidth > 1) await img.decode(); } catch {}
      if (img.naturalWidth > 1) {
        loadedUrls.add(src);
        img.classList.add("is-loaded");
      }
    },
    concurrency: 6,
  });

  let map = null, allPhotos = [], filteredPhotos = [], markers = [], markerMeta = [], lastRenderedZoom = null, selectedId = null, currentDark = isDarkTheme(), pingMarker = null, pingEl = null;

  function showPing(photo) {
    if (!map || !photo) return;
    if (!pingEl) {
      pingEl = document.createElement("span");
      pingEl.className = "gallery-map__ping";
      pingEl.setAttribute("aria-hidden", "true");
    }
    if (!pingMarker) {
      pingMarker = new window.maplibregl.Marker({ element: pingEl, anchor: "center" }).setLngLat([photo.lng, photo.lat]).addTo(map);
    } else {
      pingMarker.setLngLat([photo.lng, photo.lat]);
    }
    pingEl.classList.add("is-active");
  }

  function hidePing() {
    pingEl?.classList.remove("is-active");
  }

  const topicName = (p) => p.topicTitleEn || p.topicTitle || "";
  const locText = (p) => [p.cityEn || p.city, topicName(p)].filter(Boolean).join(" · ");
  const toViewerItem = (p) => {
    const original = p.original || p.src;
    const albumTitle = topicName(p);
    return {
      id: p.id,
      title: p.title,
      src: original,
      original,
      thumbSrc: p.src,
      gridThumb: p.src,
      placeholder: p.placeholder,
      ratio: p.ratio || p.width / p.height,
      width: p.width || 0,
      height: p.height || 0,
      size: p.size || 0,
      format: p.format || "",
      date: p.date,
      dateTaken: p.taken || "",
      city: p.cityEn || p.city || "",
      location: locText(p),
      dimensions: p.width && p.height ? `${p.width} × ${p.height}` : "",
      albumTitle,
      albumUrl: p.topic ? `${albumBase.replace(/\/?$/, "/")}${p.topic}/` : "",
      latitude: p.lat,
      longitude: p.lng,
      exif: p.exif || null,
      tone: p.tone || null,
    };
  };
  const openViewer = (list, idx, el) => viewer?.open(list.map(toViewerItem), idx, el);
  const setStatus = (msg) => { if (statusEl) { statusEl.textContent = msg || ""; statusEl.hidden = !msg; } };
  const highlightSelection = () => markers.forEach((m) => { const el = m.getElement(); el.classList.toggle("is-selected", Boolean(selectedId && el.dataset.photoId === selectedId)); });

  function closePanel() {
    selectedId = null;
    hidePing();
    if (panel) panel.hidden = true;
    markers.forEach((m) => m.getElement().classList.remove("is-selected"));
    breadcrumb?.setLabel(null);
  }

  function createThumbImg(photo, eager = false) {
    const img = document.createElement("img");
    img.alt = photo.title;
    img.decoding = "async";
    if (loadedUrls.has(photo.src)) {
      img.src = photo.src;
      img.classList.add("is-loaded");
      return img;
    }
    img.dataset.src = photo.src;
    if (eager) thumbQueue.loadNow(img); else thumbQueue.enqueue(img);
    return img;
  }

  function showSinglePhoto(photo, triggerEl) {
    selectedId = photo.id;
    if (!panel || !panelBody || !panelTitle || !panelSub) return;
    panelTitle.textContent = photo.title;
    panelSub.textContent = [photo.date, locText(photo)].filter(Boolean).join(" · ");
    const card = document.createElement("div");
    card.className = "gallery-map__single";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "gallery-map__preview";
    btn.setAttribute("aria-label", `${container.dataset.viewLabel} · ${photo.title}`);
    btn.style.aspectRatio = String(Math.max(0.75, Math.min(2, photo.ratio || 1.5)));
    if (photo.placeholder) btn.style.backgroundImage = `url('${photo.placeholder}')`;
    btn.append(createThumbImg(photo, true));
    btn.addEventListener("click", () => openViewer(filteredPhotos, Math.max(filteredPhotos.findIndex((x) => x.id === photo.id), 0), btn));
    const footer = document.createElement("div");
    footer.className = "gallery-map__single-footer text-xs";
    const coords = document.createElement("a");
    coords.className = "gallery-map__coords";
    coords.href = `https://maps.apple.com/?ll=${photo.lat},${photo.lng}`;
    coords.target = "_blank";
    coords.rel = "noopener noreferrer";
    coords.textContent = `${formatCoords(photo.lat, photo.lng)} ↗`;
    const link = document.createElement("a");
    link.className = "gallery-map__album-link";
    link.href = `${albumBase.replace(/\/?$/, "/")}${photo.topic}/`;
    link.textContent = `${topicName(photo)} ↗`;
    footer.append(coords, link);
    card.append(btn, footer);
    panelBody.replaceChildren(card);
    panel.hidden = false;
    highlightSelection();
    breadcrumb?.setLabel((photo.cityEn || photo.city || photo.title) || null);
    if (triggerEl && document.activeElement === triggerEl) panelClose?.focus({ preventScroll: true });
  }

  function showClusterPhotos(group) {
    selectedId = group[0]?.id || null;
    if (!panel || !panelBody || !panelTitle || !panelSub) return;
    const cities = [...new Set(group.map((p) => p.cityEn || p.city).filter(Boolean))];
    const topics = [...new Set(group.map(topicName).filter(Boolean))];
    const place = cities.length === 1 ? cities[0] : topics.length === 1 ? topics[0] : "";
    panelTitle.textContent = `${group.length} ${container.dataset.photosUnit}`;
    panelSub.textContent = place || "";

    const hasMore = group.length > CLUSTER_PREVIEW_LIMIT;
    const shownCount = hasMore ? CLUSTER_PREVIEW_LIMIT - 1 : group.length;
    const previewItems = group.slice(0, shownCount);
    const remaining = group.length - shownCount;

    const wrap = document.createElement("div");
    wrap.className = "gallery-map__cluster";

    const grid = document.createElement("div");
    grid.className = "gallery-map__cluster-grid";
    previewItems.forEach((photo, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gallery-map__cluster-item";
      btn.title = `${photo.title} · ${photo.date}`;
      btn.setAttribute("aria-label", `${container.dataset.viewLabel} · ${photo.title}`);
      if (photo.placeholder) btn.style.backgroundImage = `url('${photo.placeholder}')`;
      btn.append(createThumbImg(photo, true));
      btn.addEventListener("click", () => openViewer(group, i, btn));
      btn.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") showPing(photo); }, { passive: true });
      btn.addEventListener("pointerleave", hidePing, { passive: true });
      btn.addEventListener("focus", () => showPing(photo));
      btn.addEventListener("blur", hidePing);
      grid.append(btn);
    });

    if (remaining > 0) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "gallery-map__cluster-more";
      more.setAttribute("aria-label", `View ${remaining} more photographs`);
      const num = document.createElement("span");
      num.className = "gallery-map__cluster-more-num text-lg";
      num.textContent = `+${remaining}`;
      const lbl = document.createElement("span");
      lbl.className = "gallery-map__cluster-more-label text-xs";
      lbl.textContent = "More";
      more.append(num, lbl);
      more.addEventListener("click", () => {
        const b = boundsOf(group);
        if (Math.max(b.maxLng - b.minLng, b.maxLat - b.minLat) > 0.0008 && map.getZoom() < 15) {
          fitPhotos(group, true);
        } else {
          openViewer(group, shownCount, more);
        }
      });
      grid.append(more);
    }

    const meta = document.createElement("div");
    meta.className = "gallery-map__cluster-meta";
    const lead = group[0];
    if (lead) {
      const coordRow = document.createElement("a");
      coordRow.className = "gallery-map__cluster-meta-row gallery-map__coords text-xs";
      coordRow.href = `https://maps.apple.com/?ll=${lead.lat},${lead.lng}`;
      coordRow.target = "_blank";
      coordRow.rel = "noopener noreferrer";
      coordRow.textContent = `${formatCoords(lead.lat, lead.lng)} ↗`;
      meta.append(coordRow);
    }
    const dates = group.map((p) => p.date).filter(Boolean).sort();
    if (dates.length) {
      const dateRow = document.createElement("span");
      dateRow.className = "gallery-map__cluster-meta-row text-xs";
      dateRow.textContent = dates[0] === dates.at(-1)
        ? formatPrettyDate(dates[0])
        : `${formatPrettyDate(dates[0])} – ${formatPrettyDate(dates.at(-1))}`;
      meta.append(dateRow);
    }

    wrap.append(grid, meta);
    panelBody.replaceChildren(wrap);
    hidePing();
    highlightSelection();
    breadcrumb?.setLabel(place || null);
    panel.hidden = false;
  }

  function fitPhotos(photos, animate = true) {
    if (!map || !photos.length) return;
    if (photos.length === 1) return map.easeTo({ center: [photos[0].lng, photos[0].lat], zoom: 13, duration: animate ? 600 : 0 });
    const { minLng, maxLng, minLat, maxLat } = boundsOf(photos);
    if (maxLng - minLng < 0.0005 && maxLat - minLat < 0.0005) return map.easeTo({ center: [minLng, minLat], zoom: 15, duration: animate ? 600 : 0 });
    const pad = Math.max(36, Math.min(80, Math.round(Math.min(canvas.clientWidth, canvas.clientHeight) * 0.14)));
    map.fitBounds([[minLng, minLat], [maxLng, maxLat]], { padding: pad, maxZoom: 15, duration: animate ? 650 : 0 });
  }

  function hydrateVisibleMarkers() {
    if (!map || !markerMeta.length) return;
    const bounds = map.getBounds();
    for (const meta of markerMeta) {
      if (meta.hydrated) continue;
      if (!bounds.contains([meta.lng, meta.lat])) continue;
      meta.hydrated = true;
      meta.frame.append(createThumbImg(meta.cover));
    }
  }

  function renderMarkers(force = false) {
    if (!map) return;
    const zoom = map.getZoom();
    if (!force && lastRenderedZoom !== null && Math.abs(zoom - lastRenderedZoom) < 0.05 && markers.length) {
      hydrateVisibleMarkers();
      return;
    }
    lastRenderedZoom = zoom;
    markers.forEach((m) => m.remove());
    markers = [];
    markerMeta = [];
    if (!filteredPhotos.length) return;
    const bounds = map.getBounds();
    for (const cluster of clusterPhotos(filteredPhotos, zoom)) {
      const isCluster = cluster.photos.length > 1;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = isCluster ? "gallery-map__pin gallery-map__pin--cluster" : "gallery-map__pin";
      btn.dataset.photoId = cluster.cover.id;
      btn.setAttribute("aria-label", isCluster ? `${cluster.photos.length} ${container.dataset.photosUnit}` : `${cluster.cover.title} · ${cluster.cover.date}`);
      const frame = document.createElement("span");
      frame.className = "gallery-map__pin-frame";
      if (cluster.cover.placeholder) frame.style.backgroundImage = `url('${cluster.cover.placeholder}')`;
      const hydrated = bounds.contains([cluster.lng, cluster.lat]);
      if (hydrated) frame.append(createThumbImg(cluster.cover));
      btn.append(frame);
      if (isCluster) {
        const badge = document.createElement("span");
        badge.className = "gallery-map__pin-badge text-xs";
        badge.textContent = String(cluster.photos.length);
        btn.append(badge);
      }
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (isCluster) showClusterPhotos(cluster.photos);
        else showSinglePhoto(cluster.cover, btn);
      });
      const marker = new window.maplibregl.Marker({ element: btn, anchor: "bottom" }).setLngLat([cluster.lng, cluster.lat]).addTo(map);
      markers.push(marker);
      markerMeta.push({ marker, lng: cluster.lng, lat: cluster.lat, cover: cluster.cover, frame, hydrated });
    }
    highlightSelection();
  }

  function applyFilterState(state, shouldFit = true) {
    filteredPhotos = allPhotos.filter((p) => matchesGalleryFilters([[p.year, p.topic, p.place]], state));
    if (countEl) countEl.textContent = filteredPhotos.length < allPhotos.length ? `${filteredPhotos.length} / ${allPhotos.length}` : String(allPhotos.length);
    if (badgeEl && badgeText) {
      badgeText.textContent = filteredPhotos.length < allPhotos.length
        ? `${filteredPhotos.length} / ${allPhotos.length} ${container.dataset.photosUnit}`
        : `${allPhotos.length} ${container.dataset.photosUnit}`;
      badgeEl.hidden = allPhotos.length === 0;
    }
    window.dispatchEvent(new CustomEvent("gnix:gallery-map-count", { detail: { matched: filteredPhotos.length, total: allPhotos.length } }));
    if (selectedId && !filteredPhotos.some((p) => p.id === selectedId)) closePanel();
    renderMarkers(true);
    if (!filteredPhotos.length) setStatus(container.dataset.emptyLabel);
    else { setStatus(""); if (shouldFit) fitPhotos(filteredPhotos, true); }
  }

  const readState = () => parseGalleryFilters(location.search, { view: "map" }, [...new Set(allPhotos.map((p) => p.year))]);
  panelClose?.addEventListener("click", closePanel);

  // Mobile swipe-down to dismiss the map detail bottom card.
  if (panel) {
    const panelHead = panel.querySelector(".gallery-map__panel-head");
    const panelVel = createVelocityTracker(90);
    let panelDrag = null;
    let panelY = 0;
    let panelVy = 0;
    let panelTargetY = 0;
    let panelClosing = false;

    const panelLoop = createFrameLoop((dt) => {
      const res = stepSpring(panelY, panelVy, panelTargetY, dt, {
        damping: 1.0,
        response: panelClosing ? 0.24 : 0.28,
        epsPos: 0.4,
        epsVel: 3,
      });
      panelY = res.pos;
      panelVy = res.vel;
      panel.style.transform = `translate3d(0, ${panelY.toFixed(2)}px, 0)`;
      if (!res.settled) return true;
      panel.style.removeProperty("transform");
      const shouldClose = panelClosing;
      panelClosing = false;
      panelY = 0;
      panelVy = 0;
      if (shouldClose) closePanel();
      return false;
    });

    panel.addEventListener("touchstart", (e) => {
      if (innerWidth > 640 || panel.hidden || e.touches.length !== 1) return;
      if (e.target.closest("a, button")) return;
      const t = e.touches[0];
      const inHead = Boolean(panelHead?.contains(e.target));
      if (!inHead && panelBody && panelBody.scrollTop > 1) return;
      panelLoop.stop();
      panelVel.reset();
      panelVel.push(t.clientX, t.clientY);
      panelDrag = { id: t.identifier, x: t.clientX, y: t.clientY, lockY: t.clientY, startY: panelY, inHead, locked: false, rejected: false };
    }, { passive: true });

    panel.addEventListener("touchmove", (e) => {
      if (!panelDrag) return;
      if (e.touches.length > 1) { panelDrag = null; return; }
      let t = null;
      for (let i = 0; i < e.touches.length; i += 1) if (e.touches[i].identifier === panelDrag.id) { t = e.touches[i]; break; }
      if (!t) return;
      const dx = t.clientX - panelDrag.x;
      const dy = t.clientY - panelDrag.y;
      if (!panelDrag.locked && !panelDrag.rejected) {
        const atTop = panelDrag.inHead || !panelBody || panelBody.scrollTop <= 1;
        if (dy > 0 && dy >= Math.abs(dx) && atTop) {
          if (e.cancelable) e.preventDefault();
          if (dy >= 5) {
            panelDrag.locked = true;
            panelDrag.lockY = t.clientY;
          } else {
            return;
          }
        } else if (dy < -4 || Math.abs(dx) > 8) {
          panelDrag.rejected = true;
          return;
        } else {
          return;
        }
      }
      if (!panelDrag.locked) return;
      if (e.cancelable) e.preventDefault();
      panelVel.push(t.clientX, t.clientY);
      const raw = panelDrag.startY + (t.clientY - panelDrag.lockY);
      panelY = raw >= 0 ? raw : rubberband(raw, 40, 0.35);
      panel.style.transform = `translate3d(0, ${panelY.toFixed(2)}px, 0)`;
    }, { passive: false });

    const endPanelTouch = (e) => {
      if (!panelDrag) return;
      let t = null;
      for (let i = 0; i < e.changedTouches.length; i += 1) if (e.changedTouches[i].identifier === panelDrag.id) { t = e.changedTouches[i]; break; }
      if (!t) return;
      const g = panelDrag;
      panelDrag = null;
      if (!g.locked) return;
      const { vy } = e.type === "touchend" ? panelVel.get() : { vy: 0 };
      const h = panel.offsetHeight || 280;
      const projected = panelY + project(vy, 0.996);
      const shouldClose = panelY > 72 || projected > h * 0.42 || vy > 480;
      if (reducedMotion()) {
        panel.style.removeProperty("transform");
        panelY = 0; panelVy = 0;
        if (shouldClose) closePanel();
        return;
      }
      panelVy = vy;
      panelClosing = shouldClose;
      panelTargetY = shouldClose ? h + 24 : 0;
      panelLoop.start();
    };
    panel.addEventListener("touchend", endPanelTouch, { passive: true });
    panel.addEventListener("touchcancel", endPanelTouch, { passive: true });
  }

  container.querySelector("[data-map-zoom-in]")?.addEventListener("click", () => map?.zoomIn({ duration: 220 }));
  container.querySelector("[data-map-zoom-out]")?.addEventListener("click", () => map?.zoomOut({ duration: 220 }));
  container.querySelector("[data-map-fit]")?.addEventListener("click", () => fitPhotos(filteredPhotos, true));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && panel && !panel.hidden && !viewer?.isOpen()) closePanel(); });
  window.addEventListener("gnix:gallery-filters-change", (e) => { if (allPhotos.length) applyFilterState(e.detail?.state || readState(), true); });
  new MutationObserver(() => {
    if (!map) return;
    const dark = isDarkTheme();
    if (dark !== currentDark) { currentDark = dark; map.setStyle(dark ? DARK_STYLE : LIGHT_STYLE); }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  (async () => {
    try {
      const [res] = await Promise.all([fetch(container.dataset.mapSrc), window.maplibregl ? Promise.resolve() : loadScriptOnce(container.dataset.maplibreSrc)]);
      if (!res.ok || !window.maplibregl) throw new Error("Map assets unavailable");
      allPhotos = (await res.json()).map((p) => ({ ...p, ...projectMercator(p.lng, p.lat) }));
      map = new window.maplibregl.Map({ container: canvas, style: currentDark ? DARK_STYLE : LIGHT_STYLE, center: [108.9, 34.2], zoom: 3.8, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false });
      map.on("click", closePanel);
      let timer = 0;
      const scheduleZoom = () => { clearTimeout(timer); timer = setTimeout(() => renderMarkers(false), 60); };
      map.on("zoomend", scheduleZoom);
      map.on("moveend", hydrateVisibleMarkers);
      const initState = readState();
      const targetPhotoId = new URLSearchParams(location.search).get("photo");
      map.on("load", () => {
        const focused = targetPhotoId ? allPhotos.find((p) => p.id === targetPhotoId) : null;
        applyFilterState(initState, !focused);
        if (focused && filteredPhotos.includes(focused)) {
          showSinglePhoto(focused);
          map.easeTo({ center: [focused.lng, focused.lat], zoom: 14.5, duration: 700 });
          map.once("moveend", () => renderMarkers(true));
        }
      });
    } catch {
      setStatus(container.dataset.errorLabel);
    }
  })();
}

runWhenActivated(initGalleryMap);
