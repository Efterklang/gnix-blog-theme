import { matchesGalleryFilters, parseGalleryFilters } from "./gallery-filters.js";
import { createImageQueue } from "./gallery-image-queue.js";
import { createGalleryViewer } from "./gallery-viewer.js";
import { getNavbarBreadcrumb, loadScriptOnce, runWhenActivated } from "./main.js";

const LIGHT_STYLE = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";
const DARK_STYLE = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";

function isDarkTheme() {
  return getComputedStyle(document.documentElement).colorScheme.includes("dark");
}

function projectMercator(lng, lat) {
  const sin = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return {
    wx: (lng + 180) / 360,
    wy: 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI),
  };
}

function clusterPhotos(photos, zoom) {
  if (!photos.length) return [];
  const worldPx = 512 * 2 ** zoom;
  // Above z=15.5, still group near-identical coordinates so stacked indoor shots stay accessible.
  const radius = (zoom >= 15.5 ? 16 : 54) / worldPx;
  const radiusSq = radius * radius;
  const visited = new Uint8Array(photos.length);
  const clusters = [];

  for (let i = 0; i < photos.length; i += 1) {
    if (visited[i]) continue;
    visited[i] = 1;
    const seed = photos[i];
    const group = [seed];
    let sumLng = seed.lng;
    let sumLat = seed.lat;

    for (let j = i + 1; j < photos.length; j += 1) {
      if (visited[j]) continue;
      const other = photos[j];
      const dx = seed.wx - other.wx;
      const dy = seed.wy - other.wy;
      if (dx * dx + dy * dy <= radiusSq) {
        visited[j] = 1;
        group.push(other);
        sumLng += other.lng;
        sumLat += other.lat;
      }
    }

    clusters.push({
      lng: sumLng / group.length,
      lat: sumLat / group.length,
      photos: group,
      cover: group[0],
    });
  }
  return clusters;
}

function formatCoords(lat, lng) {
  const latRef = lat >= 0 ? "N" : "S";
  const lngRef = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(4)}°${latRef}, ${Math.abs(lng).toFixed(4)}°${lngRef}`;
}

function initGalleryMap() {
  const container = document.querySelector("[data-gallery-map]");
  if (!container) return;

  const canvas = container.querySelector("[data-gallery-map-canvas]");
  const statusEl = container.querySelector("[data-gallery-map-status]");
  const panel = container.querySelector("[data-gallery-map-panel]");
  const panelTitle = container.querySelector("[data-map-panel-title]");
  const panelSub = container.querySelector("[data-map-panel-sub]");
  const panelBody = container.querySelector("[data-map-panel-body]");
  const panelClose = container.querySelector("[data-map-panel-close]");
  const zoomInBtn = container.querySelector("[data-map-zoom-in]");
  const zoomOutBtn = container.querySelector("[data-map-zoom-out]");
  const fitBtn = container.querySelector("[data-map-fit]");
  const countEl = document.querySelector("[data-gallery-count]");
  const viewerEl = document.querySelector("[data-gallery-viewer]");
  const isZh = false;
  const albumBase = container.dataset.albumBase || "/gallery/";

  const viewer = createGalleryViewer(viewerEl, {
    onClose: () => thumbQueue.resume(),
  });

  const thumbQueue = createImageQueue({
    isPaused: () => Boolean(viewer?.isOpen()),
    canStart: (img) => img.isConnected && Boolean(img.dataset.src),
    load: async (img) => {
      const src = img.dataset.src;
      if (!src) return;
      delete img.dataset.src;
      await new Promise((resolve) => {
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", resolve, { once: true });
        img.src = src;
      });
      try {
        if (img.naturalWidth > 1) await img.decode();
      } catch {
        // Keep placeholder if decode fails.
      }
      if (img.naturalWidth > 1) img.classList.add("is-loaded");
    },
    concurrency: 2,
  });

  let map = null;
  let allPhotos = [];
  let filteredPhotos = [];
  let markers = [];
  let selectedId = null;
  let currentDark = isDarkTheme();

  function photoTitleTopic(photo) {
    return isZh ? photo.topicTitle : photo.topicTitleEn;
  }

  function photoLocationText(photo) {
    const city = isZh ? photo.city : photo.cityEn;
    const topic = photoTitleTopic(photo);
    return [city, topic].filter(Boolean).join(" · ");
  }

  function toViewerItem(photo) {
    return {
      title: photo.title,
      src: photo.src,
      original: photo.src,
      placeholder: photo.placeholder,
      ratio: photo.ratio || photo.width / photo.height,
      date: photo.date,
      location: photoLocationText(photo),
      latitude: photo.lat,
      longitude: photo.lng,
    };
  }

  function openPhotoInViewer(list, index, triggerEl) {
    if (!viewer) return;
    viewer.open(list.map(toViewerItem), index, triggerEl);
  }

  function setStatus(message) {
    if (!statusEl) return;
    statusEl.textContent = message || "";
    statusEl.hidden = !message;
  }

  const breadcrumb = getNavbarBreadcrumb();

  function setNavbarSelection(text) {
    breadcrumb?.setLabel(text || null);
  }

  function closePanel() {
    selectedId = null;
    if (panel) panel.hidden = true;
    for (const marker of markers) {
      marker.getElement().classList.remove("is-selected");
    }
    breadcrumb?.setLabel(null);
  }

  function createThumbImg(photo, eager = false) {
    const img = document.createElement("img");
    img.alt = photo.title;
    img.decoding = "async";
    img.dataset.src = photo.src;
    if (eager) thumbQueue.loadNow(img);
    else thumbQueue.enqueue(img);
    return img;
  }

  function showSinglePhoto(photo, triggerEl) {
    selectedId = photo.id;
    if (!panel || !panelBody || !panelTitle || !panelSub) return;

    panelTitle.textContent = photo.title;
    panelSub.textContent = [photo.date, photoLocationText(photo)].filter(Boolean).join(" · ");
    panelBody.replaceChildren();

    const card = document.createElement("div");
    card.className = "gallery-map__single";

    const previewBtn = document.createElement("button");
    previewBtn.type = "button";
    previewBtn.className = "gallery-map__preview";
    previewBtn.setAttribute("aria-label", `${container.dataset.viewLabel} · ${photo.title}`);
    previewBtn.style.aspectRatio = String(Math.max(0.75, Math.min(2, photo.ratio || 1.5)));
    if (photo.placeholder) previewBtn.style.backgroundImage = `url('${photo.placeholder}')`;
    previewBtn.append(createThumbImg(photo, true));
    previewBtn.addEventListener("click", () => {
      const idx = filteredPhotos.findIndex((item) => item.id === photo.id);
      openPhotoInViewer(filteredPhotos, Math.max(idx, 0), previewBtn);
    });

    const footer = document.createElement("div");
    footer.className = "gallery-map__single-footer";

    const coords = document.createElement("span");
    coords.className = "gallery-map__coords";
    coords.textContent = formatCoords(photo.lat, photo.lng);

    const albumLink = document.createElement("a");
    albumLink.className = "gallery-map__album-link";
    albumLink.href = `${albumBase.replace(/\/?$/, "/")}${photo.topic}/`;
    albumLink.textContent = `${photoTitleTopic(photo)} ↗`;

    footer.append(coords, albumLink);
    card.append(previewBtn, footer);
    panelBody.append(card);
    panel.hidden = false;
    highlightSelection();
    setNavbarSelection((isZh ? photo.city : photo.cityEn) || photo.title);
    if (triggerEl && document.activeElement === triggerEl) {
      panelClose?.focus({ preventScroll: true });
    }
  }

  function showClusterPhotos(group) {
    selectedId = group[0]?.id || null;
    if (!panel || !panelBody || !panelTitle || !panelSub) return;

    const cities = [...new Set(group.map((p) => (isZh ? p.city : p.cityEn)).filter(Boolean))];
    const topics = [...new Set(group.map((p) => photoTitleTopic(p)).filter(Boolean))];
    panelTitle.textContent = cities.length === 1 ? cities[0] : topics.length === 1 ? topics[0] : `${group.length} ${container.dataset.photosUnit}`;
    const dates = group.map((p) => p.date).sort();
    const dateRange = dates[0] === dates.at(-1) ? dates[0] : `${dates[0]} – ${dates.at(-1)}`;
    panelSub.textContent = `${group.length} ${container.dataset.photosUnit} · ${dateRange}`;
    panelBody.replaceChildren();

    const grid = document.createElement("div");
    grid.className = "gallery-map__cluster-grid";

    group.forEach((photo, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gallery-map__cluster-item";
      btn.title = `${photo.title} · ${photo.date}`;
      btn.setAttribute("aria-label", `${container.dataset.viewLabel} · ${photo.title}`);
      if (photo.placeholder) btn.style.backgroundImage = `url('${photo.placeholder}')`;
      btn.append(createThumbImg(photo, index < 4));
      btn.addEventListener("click", () => openPhotoInViewer(group, index, btn));
      grid.append(btn);
    });

    panelBody.append(grid);
    const place = cities.length === 1 ? cities[0] : topics.length === 1 ? topics[0] : "";
    setNavbarSelection(place ? `${place} · ${group.length}` : `${group.length}`);
    panel.hidden = false;
  }

  function highlightSelection() {
    for (const marker of markers) {
      const el = marker.getElement();
      el.classList.toggle("is-selected", Boolean(selectedId && el.dataset.photoId === selectedId));
    }
  }

  function fitPhotos(photos, animate = true) {
    if (!map || !photos.length) return;
    if (photos.length === 1) {
      map.easeTo({ center: [photos[0].lng, photos[0].lat], zoom: 13, duration: animate ? 600 : 0 });
      return;
    }
    let minLng = Infinity;
    let maxLng = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (const photo of photos) {
      if (photo.lng < minLng) minLng = photo.lng;
      if (photo.lng > maxLng) maxLng = photo.lng;
      if (photo.lat < minLat) minLat = photo.lat;
      if (photo.lat > maxLat) maxLat = photo.lat;
    }
    if (maxLng - minLng < 0.0005 && maxLat - minLat < 0.0005) {
      map.easeTo({ center: [minLng, minLat], zoom: 15, duration: animate ? 600 : 0 });
      return;
    }
    const pad = Math.min(80, Math.round(Math.min(canvas.clientWidth, canvas.clientHeight) * 0.14));
    map.fitBounds(
      [
        [minLng, minLat],
        [maxLng, maxLat],
      ],
      { padding: Math.max(36, pad), maxZoom: 15, duration: animate ? 650 : 0 },
    );
  }

  function clearMarkers() {
    for (const marker of markers) marker.remove();
    markers = [];
  }

  function renderMarkers() {
    if (!map) return;
    clearMarkers();
    if (!filteredPhotos.length) return;

    const zoom = map.getZoom();
    const bounds = map.getBounds();
    const clusters = clusterPhotos(filteredPhotos, zoom);

    for (const cluster of clusters) {
      const isCluster = cluster.photos.length > 1;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = isCluster ? "gallery-map__pin gallery-map__pin--cluster" : "gallery-map__pin";
      btn.dataset.photoId = cluster.cover.id;
      btn.setAttribute(
        "aria-label",
        isCluster
          ? `${cluster.photos.length} ${container.dataset.photosUnit}`
          : `${cluster.cover.title} · ${cluster.cover.date}`,
      );

      const frame = document.createElement("span");
      frame.className = "gallery-map__pin-frame";
      if (cluster.cover.placeholder) frame.style.backgroundImage = `url('${cluster.cover.placeholder}')`;

      if (bounds.contains([cluster.lng, cluster.lat])) {
        frame.append(createThumbImg(cluster.cover));
      }
      btn.append(frame);

      if (isCluster) {
        const badge = document.createElement("span");
        badge.className = "gallery-map__pin-badge";
        badge.textContent = String(cluster.photos.length);
        btn.append(badge);
      }

      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        if (isCluster) {
          let minLng = Infinity;
          let maxLng = -Infinity;
          let minLat = Infinity;
          let maxLat = -Infinity;
          for (const photo of cluster.photos) {
            if (photo.lng < minLng) minLng = photo.lng;
            if (photo.lng > maxLng) maxLng = photo.lng;
            if (photo.lat < minLat) minLat = photo.lat;
            if (photo.lat > maxLat) maxLat = photo.lat;
          }
          const spread = Math.max(maxLng - minLng, maxLat - minLat);
          if (spread > 0.0008 && map.getZoom() < 15) {
            fitPhotos(cluster.photos, true);
          }
          showClusterPhotos(cluster.photos);
        } else {
          showSinglePhoto(cluster.cover, btn);
        }
      });

      const marker = new window.maplibregl.Marker({ element: btn, anchor: "bottom" })
        .setLngLat([cluster.lng, cluster.lat])
        .addTo(map);
      markers.push(marker);
    }

    highlightSelection();
  }

  function applyFilterState(state, shouldFit = true) {
    filteredPhotos = allPhotos.filter((photo) => matchesGalleryFilters([[photo.year, photo.topic, photo.place]], state));
    if (countEl) {
      countEl.textContent = filteredPhotos.length < allPhotos.length ? `${filteredPhotos.length} / ${allPhotos.length}` : String(allPhotos.length);
    }
    if (selectedId && !filteredPhotos.some((photo) => photo.id === selectedId)) closePanel();
    renderMarkers();
    if (!filteredPhotos.length) {
      setStatus(container.dataset.emptyLabel);
    } else {
      setStatus("");
      if (shouldFit) fitPhotos(filteredPhotos, true);
    }
  }

  function readCurrentState() {
    const years = [...new Set(allPhotos.map((p) => p.year))];
    return parseGalleryFilters(location.search, { view: "map" }, years);
  }

  panelClose?.addEventListener("click", closePanel);
  zoomInBtn?.addEventListener("click", () => map?.zoomIn({ duration: 220 }));
  zoomOutBtn?.addEventListener("click", () => map?.zoomOut({ duration: 220 }));
  fitBtn?.addEventListener("click", () => fitPhotos(filteredPhotos, true));

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && panel && !panel.hidden && !viewer?.isOpen()) {
      closePanel();
    }
  });

  window.addEventListener("gnix:gallery-filters-change", (event) => {
    if (!allPhotos.length) return;
    applyFilterState(event.detail?.state || readCurrentState(), true);
  });

  const themeObserver = new MutationObserver(() => {
    if (!map) return;
    const nextDark = isDarkTheme();
    if (nextDark === currentDark) return;
    currentDark = nextDark;
    map.setStyle(currentDark ? DARK_STYLE : LIGHT_STYLE);
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  (async () => {
    try {
      const [response] = await Promise.all([
        fetch(container.dataset.mapSrc),
        window.maplibregl ? Promise.resolve() : loadScriptOnce(container.dataset.maplibreSrc),
      ]);
      if (!response.ok || !window.maplibregl) throw new Error("Map assets unavailable");
      const raw = await response.json();
      allPhotos = raw.map((photo) => ({ ...photo, ...projectMercator(photo.lng, photo.lat) }));

      map = new window.maplibregl.Map({
        container: canvas,
        style: currentDark ? DARK_STYLE : LIGHT_STYLE,
        center: [108.9, 34.2],
        zoom: 3.8,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
      });

      map.on("click", () => closePanel());
      let renderTimer = 0;
      const scheduleRender = () => {
        clearTimeout(renderTimer);
        renderTimer = setTimeout(renderMarkers, 60);
      };
      map.on("zoomend", scheduleRender);
      map.on("moveend", scheduleRender);

      const initialState = readCurrentState();
      map.on("load", () => {
        applyFilterState(initialState, true);
      });
    } catch {
      setStatus(container.dataset.errorLabel);
    }
  })();
}

runWhenActivated(initGalleryMap);
