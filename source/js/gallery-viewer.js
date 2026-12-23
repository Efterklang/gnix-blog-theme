import { createExifIcon } from "./gallery-icons.js";
import { clamp, createFrameLoop, createVelocityTracker, getAmbientBackdrop, project, reducedMotion, rubberband, stepSpring } from "./gallery-spring.js";
import { attachViewerZoom } from "./gallery-zoom.js";
import { loadScriptOnce, loadStyleOnce } from "./main.js";

const EMPTY_GIF = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
const LIGHT_MAP_STYLE = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";
const DARK_MAP_STYLE = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";
const INSPECTOR_PREF_KEY = "gnix:viewer-inspector";
const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_FLIP_OPEN = "cubic-bezier(0.2, 0.9, 0.25, 1)";
const EASE_FLIP_CLOSE = "cubic-bezier(0.22, 1, 0.36, 1)";
const SWIPE_GAP = 24;
const DECODED_CACHE_MAX = 12;

function visibleRectOf(el) {
  if (!el || !el.isConnected) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return null;
  if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return null;
  return r;
}

function findTouchById(touchList, id) {
  for (let i = 0; i < touchList.length; i += 1) {
    if (touchList[i].identifier === id) return touchList[i];
  }
  return null;
}

export function createGalleryViewer(viewer, { onShow, onLoad, onClose, mapBase } = {}) {
  if (!viewer || typeof viewer.showModal !== "function") return null;

  const backdropEl = viewer.querySelector("[data-viewer-backdrop]");
  const stage = viewer.querySelector("[data-viewer-stage]");
  const toolbarEl = viewer.querySelector(".gallery-viewer-toolbar");
  const photoSlot = viewer.querySelector("[data-viewer-photo-slot]");
  const photoFrame = viewer.querySelector("[data-viewer-photo]");
  const loadingEl = viewer.querySelector("[data-viewer-loading]");
  const strip = viewer.querySelector("[data-viewer-strip]");
  const inspector = viewer.querySelector("[data-viewer-inspector]");
  const inspectorHead = inspector?.querySelector(".gallery-viewer-inspector__head");
  const inspectorToggle = viewer.querySelector("[data-viewer-inspector-toggle]");
  const inspectorClose = viewer.querySelector("[data-viewer-inspector-close]");
  const inspectorBody = viewer.querySelector("[data-viewer-inspector-body]");
  const previousEdge = viewer.querySelector("[data-viewer-previous-edge]");
  const nextEdge = viewer.querySelector("[data-viewer-next-edge]");
  const zoomBadge = viewer.querySelector("[data-viewer-zoom-badge]");
  const closeBtn = viewer.querySelector("[data-viewer-close]");
  const fields = Object.fromEntries(
    ["title", "meta", "album", "dimensions", "original", "counter", "map"].map((name) => [name, viewer.querySelector(`[data-viewer-${name}]`)]),
  );

  let items = [];
  let active = 0;
  let showToken = 0;
  let trigger = null;
  let restoreFocusOnClose = false;
  let hiddenSourceEl = null;
  let stepAnim = null;
  let flipAnim = null;
  let closing = false;
  let enterFrame = 0;
  let closeFallbackTimer = 0;
  let loadingTimer = 0;
  let zoomBadgeTimer = 0;
  let backdropDown = null;
  let stripButtons = [];
  let activeThumb = null;
  let stripObserver = null;
  let inspectorOpen = false;
  let chromeVisible = false;
  let inspectorRenderedItem = null;
  let pendingHeavy = null;
  let miniMapTimer = 0;
  let suppressStripClickUntil = 0;
  let histToken = 0;
  let miniMapToken = 0;
  let miniMapInstance = null;
  const histCache = new Map();
  let histCtx = null;

  // Bounded LRU cache of pre-decoded full-res images for instant zero-flash swipes.
  const decodedCache = new Map();
  const inFlightPreloads = new Set();

  // Mobile inspector sheet physics state (unified rAF spring for sheet + photo lift + strip).
  let sheetProgress = 0;
  let sheetVel = 0;
  let sheetTarget = 0;
  let sheetSpringDamping = 1.0;
  let sheetHeightCache = 0;
  let sheetLiftCache = null;
  let inspectorDragState = null;

  // 3-slide physical horizontal swipe carousel state.
  let swipeState = null;

  const isMobileViewport = () => window.matchMedia?.("(max-width: 899px)").matches;
  const isDarkTheme = () => getComputedStyle(document.documentElement).colorScheme.includes("dark");

  function cacheDecodedImage(src, img, ratio) {
    if (!src || !img) return;
    if (decodedCache.has(src)) decodedCache.delete(src);
    decodedCache.set(src, { img, ratio });
    if (decodedCache.size > DECODED_CACHE_MAX) {
      const oldest = decodedCache.keys().next().value;
      decodedCache.delete(oldest);
    }
  }

  function preloadIndex(index) {
    const target = items[index];
    if (!target?.src || decodedCache.has(target.src) || inFlightPreloads.has(target.src)) return;
    inFlightPreloads.add(target.src);
    const img = new Image();
    img.decoding = "async";
    img.onload = async () => {
      try { await img.decode(); } catch {}
      inFlightPreloads.delete(target.src);
      if (img.naturalWidth > 1 && img.naturalHeight > 1) {
        const ratio = img.naturalWidth / img.naturalHeight;
        target.ratio = ratio;
        cacheDecodedImage(target.src, img, ratio);
      }
    };
    img.onerror = () => {
      inFlightPreloads.delete(target.src);
    };
    img.src = target.src;
  }

  function destroyMiniMap() {
    clearTimeout(miniMapTimer);
    miniMapTimer = 0;
    miniMapToken += 1;
    if (miniMapInstance) {
      try { miniMapInstance.remove(); } catch {}
      miniMapInstance = null;
    }
  }

  async function mountMiniMap(mountEl, lat, lng) {
    destroyMiniMap();
    const token = miniMapToken;
    const jsSrc = viewer.dataset.maplibreSrc;
    const cssSrc = viewer.dataset.maplibreCss;
    if (!mountEl || !jsSrc) return;
    try {
      await Promise.all([
        cssSrc ? loadStyleOnce(cssSrc) : Promise.resolve(),
        window.maplibregl ? Promise.resolve() : loadScriptOnce(jsSrc),
      ]);
      if (token !== miniMapToken || !mountEl.isConnected || !window.maplibregl) return;
      const dark = isDarkTheme();
      const m = new window.maplibregl.Map({
        container: mountEl,
        style: dark ? DARK_MAP_STYLE : LIGHT_MAP_STYLE,
        center: [lng, lat],
        zoom: 13.5,
        interactive: false,
        attributionControl: false,
      });
      const dot = document.createElement("span");
      dot.className = "gallery-viewer-minimap__dot";
      dot.setAttribute("aria-hidden", "true");
      new window.maplibregl.Marker({ element: dot, anchor: "center" }).setLngLat([lng, lat]).addTo(m);
      miniMapInstance = m;
    } catch {}
  }

  function formatCaptured(item) {
    if (item.dateTaken) {
      const dt = new Date(item.dateTaken);
      if (!Number.isNaN(dt.getTime())) {
        const hh = String(dt.getHours()).padStart(2, "0");
        const mm = String(dt.getMinutes()).padStart(2, "0");
        const ss = String(dt.getSeconds()).padStart(2, "0");
        return item.date ? `${item.date} ${hh}:${mm}:${ss}` : `${dt.toISOString().slice(0, 10)} ${hh}:${mm}:${ss}`;
      }
    }
    return item.date || "";
  }

  function formatFileSize(bytes) {
    const n = Number(bytes);
    if (!Number.isFinite(n) || n <= 0) return "";
    if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.round(n / 1024)} KB`;
  }

  function formatLat(lat) {
    const n = Number(lat);
    return Number.isFinite(n) ? `${Math.abs(n).toFixed(5)}° ${n >= 0 ? "N" : "S"}` : "";
  }

  function formatLng(lng) {
    const n = Number(lng);
    return Number.isFinite(n) ? `${Math.abs(n).toFixed(5)}° ${n >= 0 ? "E" : "W"}` : "";
  }

  function formatToneType(type) {
    const map = { normal: "Normal", "low-key": "Low-Key", "high-key": "High-Key", "high-contrast": "High Contrast" };
    return map[String(type || "").toLowerCase()] || (type ? String(type) : "");
  }

  // 64x64 downsample = 4x faster than 128x128 with indistinguishable 128-bin luminance/RGB distribution.
  function computeHistogramFromImage(img) {
    const SIZE = 64;
    if (!histCtx) {
      const c = document.createElement("canvas");
      c.width = SIZE;
      c.height = SIZE;
      histCtx = c.getContext("2d", { willReadFrequently: true });
    }
    if (!histCtx) return null;
    histCtx.clearRect(0, 0, SIZE, SIZE);
    histCtx.drawImage(img, 0, 0, SIZE, SIZE);
    const { data } = histCtx.getImageData(0, 0, SIZE, SIZE);
    const BINS = 128;
    const r = new Uint32Array(BINS);
    const g = new Uint32Array(BINS);
    const b = new Uint32Array(BINS);
    const l = new Uint32Array(BINS);
    let lumSum = 0, lumSq = 0, shadows = 0, highlights = 0, pixels = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const pr = data[i], pg = data[i + 1], pb = data[i + 2];
      r[pr >> 1] += 1;
      g[pg >> 1] += 1;
      b[pb >> 1] += 1;
      const lum = Math.min(255, Math.round(0.2126 * pr + 0.7152 * pg + 0.0722 * pb));
      l[lum >> 1] += 1;
      lumSum += lum;
      lumSq += lum * lum;
      if (lum < 64) shadows += 1;
      else if (lum > 191) highlights += 1;
      pixels += 1;
    }
    const mean = pixels ? lumSum / pixels : 128;
    const std = pixels ? Math.sqrt(Math.max(0, lumSq / pixels - mean * mean)) : 40;
    const brightness = Math.round((mean / 255) * 100);
    const contrast = Math.min(100, Math.round((std / 128) * 100));
    const shadowRatio = pixels ? shadows / pixels : 0;
    const highlightRatio = pixels ? highlights / pixels : 0;
    const toneType = brightness < 35 ? "low-key" : brightness > 68 ? "high-key" : contrast > 58 ? "high-contrast" : "normal";
    return { r, g, b, l, bins: BINS, tone: { toneType, brightness, contrast, shadowRatio, highlightRatio } };
  }

  function drawHistogram(canvas, bins) {
    if (!canvas || !bins) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = canvas.clientWidth || 260;
    const cssH = canvas.clientHeight || 84;
    const w = Math.round(cssW * dpr);
    const h = Math.round(cssH * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const dark = isDarkTheme();
    ctx.strokeStyle = dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";
    ctx.lineWidth = 0.5;
    for (let i = 1; i <= 3; i += 1) {
      const y = Math.round((cssH / 4) * i) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(cssW, y);
      ctx.stroke();
    }

    let maxVal = 1;
    for (let i = 0; i < bins.bins; i += 1) {
      if (bins.l[i] > maxVal) maxVal = bins.l[i];
      if (bins.r[i] > maxVal) maxVal = bins.r[i];
      if (bins.g[i] > maxVal) maxVal = bins.g[i];
      if (bins.b[i] > maxVal) maxVal = bins.b[i];
    }

    const barW = cssW / bins.bins;
    const drawBars = (arr, color) => {
      ctx.fillStyle = color;
      for (let i = 0; i < bins.bins; i += 1) {
        const bh = (arr[i] / maxVal) * (cssH - 4);
        if (bh <= 0.4) continue;
        ctx.fillRect(i * barW, cssH - bh, Math.max(0.9, barW * 0.82), bh);
      }
    };

    drawBars(bins.l, dark ? "rgba(255,255,255,0.22)" : "rgba(0,0,0,0.14)");
    ctx.globalCompositeOperation = dark ? "screen" : "multiply";
    drawBars(bins.r, dark ? "rgba(255,105,97,0.68)" : "rgba(210,70,70,0.42)");
    drawBars(bins.g, dark ? "rgba(52,199,89,0.65)" : "rgba(56,158,76,0.40)");
    drawBars(bins.b, dark ? "rgba(64,156,255,0.70)" : "rgba(52,118,220,0.42)");
    ctx.globalCompositeOperation = "source-over";
  }

  function loadHistogram(canvas, item, onToneComputed) {
    if (!canvas || !item) return;
    const token = ++histToken;
    const key = item.gridThumb || item.thumbSrc || item.placeholder || "";
    if (!key) return;
    if (histCache.has(key)) {
      const cached = histCache.get(key);
      drawHistogram(canvas, cached);
      if (cached.tone && !item.tone) onToneComputed?.(cached.tone);
      return;
    }
    const drawFallback = () => {
      if (!item.placeholder || token !== histToken) return;
      const phImg = new Image();
      phImg.onload = () => {
        if (token !== histToken) return;
        const bins = computeHistogramFromImage(phImg);
        if (bins) {
          histCache.set(item.placeholder, bins);
          drawHistogram(canvas, bins);
          if (bins.tone && !item.tone) onToneComputed?.(bins.tone);
        }
      };
      phImg.src = item.placeholder;
    };
    const remoteSrc = item.gridThumb || item.thumbSrc;
    if (remoteSrc && !remoteSrc.startsWith("data:")) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = () => {
        if (token !== histToken) return;
        try {
          const bins = computeHistogramFromImage(img);
          if (bins) {
            histCache.set(key, bins);
            drawHistogram(canvas, bins);
            if (bins.tone && !item.tone) onToneComputed?.(bins.tone);
            return;
          }
        } catch {}
        drawFallback();
      };
      img.onerror = drawFallback;
      img.src = remoteSrc;
    } else {
      drawFallback();
    }
  }

  function createRow(label, value) {
    const row = document.createElement("div");
    row.className = "gallery-viewer-ledger__row";
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    if (typeof value === "string" || typeof value === "number") dd.textContent = String(value);
    else dd.append(value);
    row.append(dt, dd);
    return row;
  }

  function createSection(titleText) {
    const sec = document.createElement("section");
    sec.className = "gallery-viewer-inspector__section";
    if (titleText) {
      const h = document.createElement("h4");
      h.className = "gallery-viewer-inspector__heading";
      h.textContent = titleText;
      sec.append(h);
    }
    return sec;
  }

  function flushInspectorHeavy(delayMapMs = 0) {
    const job = pendingHeavy;
    if (!job || !inspector || inspector.hidden) return;
    if (items[active] !== job.item) return;
    pendingHeavy = null;
    loadHistogram(job.histCanvas, job.item, job.fillToneStats);
    if (job.miniMapMount && job.hasCoords) {
      clearTimeout(miniMapTimer);
      if (delayMapMs > 0) {
        miniMapTimer = setTimeout(() => {
          miniMapTimer = 0;
          if (inspectorOpen && !inspectorDragState && items[active] === job.item && job.miniMapMount.isConnected) {
            mountMiniMap(job.miniMapMount, job.lat, job.lng);
          }
        }, delayMapMs);
      } else {
        mountMiniMap(job.miniMapMount, job.lat, job.lng);
      }
    }
  }

  function renderInspector(item, { deferHeavy = false, delayMapMs = 0 } = {}) {
    if (!inspector || !inspectorBody || !item) return;
    destroyMiniMap();
    pendingHeavy = null;
    const ex = item.exif || {};
    const frag = document.createDocumentFragment();

    // 1. Basic Information
    const basicSec = createSection("Basic Information");
    const basicList = document.createElement("dl");
    basicList.className = "gallery-viewer-ledger";
    const w = Number(item.width), h = Number(item.height);
    const mp = w > 0 && h > 0 ? `${Math.round((w * h) / 1e6) || ((w * h) / 1e6).toFixed(1)} MP` : "";
    const basicRows = [
      ["Filename", item.title],
      ["Format", item.format],
      ["Dimensions", item.dimensions || (w && h ? `${w} × ${h}` : "")],
      ["File Size", formatFileSize(item.size)],
      ["Pixels", mp],
      ["Color Space", ex.colorSpace],
      ["Rating", ex.rating > 0 ? "★".repeat(Math.min(5, ex.rating)) : ""],
      ["Capture Time", formatCaptured(item)],
      ["Time Zone", ex.tz],
      ["Artist", ex.artist],
      ["Copyright", ex.copyright],
      ["Software", ex.software],
    ].filter(([, v]) => v != null && v !== "");
    for (const [k, v] of basicRows) basicList.append(createRow(k, v));
    if (basicRows.length) {
      basicSec.append(basicList);
      frag.append(basicSec);
    }

    // 2. Capture Parameters
    const paramItems = [
      ["lens", ex.focalLength35 || ex.focalLength],
      ["aperture", ex.aperture],
      ["shutter", ex.shutter],
      ["iso", ex.iso != null ? `ISO ${ex.iso}` : ""],
      ["ev", ex.ev],
    ].filter(([, v]) => Boolean(v));
    if (paramItems.length) {
      const pSec = createSection("Capture Parameters");
      const pGrid = document.createElement("div");
      pGrid.className = "gallery-viewer-params";
      for (const [kind, val] of paramItems) {
        const pill = document.createElement("div");
        pill.className = "gallery-viewer-param";
        const iconWrap = document.createElement("span");
        iconWrap.className = "gallery-viewer-param__icon";
        const svg = createExifIcon(kind);
        if (svg) iconWrap.append(svg);
        const v = document.createElement("span");
        v.className = "gallery-viewer-param__value";
        v.textContent = String(val);
        pill.append(iconWrap, v);
        pGrid.append(pill);
      }
      pSec.append(pGrid);
      frag.append(pSec);
    }

    // 3. Album / Tags
    if (item.albumUrl && item.albumTitle) {
      const aSec = createSection("Album");
      const chip = document.createElement("a");
      chip.className = "gallery-viewer-inspector__tag";
      chip.href = item.albumUrl;
      chip.textContent = `${item.albumTitle} ↗`;
      aSec.append(chip);
      frag.append(aSec);
    }

    // 4. Tone Analysis & RGB/Luminance Histogram
    const toneSec = createSection("Tone Analysis");
    const toneStatsEl = document.createElement("div");
    toneStatsEl.className = "gallery-viewer-tone";
    const fillToneStats = (tone) => {
      if (!tone) return;
      const top = document.createElement("dl");
      top.className = "gallery-viewer-ledger";
      top.append(createRow("Tone Type", formatToneType(tone.toneType)));
      const grid2 = document.createElement("div");
      grid2.className = "gallery-viewer-tone__grid";
      for (const [lbl, val] of [
        ["Brightness", `${tone.brightness}%`],
        ["Contrast", `${tone.contrast}%`],
        ["Shadow Ratio", `${Math.round((tone.shadowRatio || 0) * 100)}%`],
        ["Highlight Ratio", `${Math.round((tone.highlightRatio || 0) * 100)}%`],
      ]) {
        const cell = document.createElement("div");
        cell.className = "gallery-viewer-tone__cell";
        const k = document.createElement("span");
        k.textContent = lbl;
        const v = document.createElement("strong");
        v.textContent = val;
        cell.append(k, v);
        grid2.append(cell);
      }
      toneStatsEl.replaceChildren(top, grid2);
    };
    if (item.tone) fillToneStats(item.tone);
    const histWrap = document.createElement("div");
    histWrap.className = "gallery-viewer-histogram-wrap";
    const histCanvas = document.createElement("canvas");
    histCanvas.className = "gallery-viewer-histogram";
    histCanvas.width = 260;
    histCanvas.height = 84;
    histCanvas.setAttribute("aria-hidden", "true");
    histWrap.append(histCanvas);
    toneSec.append(toneStatsEl, histWrap);
    frag.append(toneSec);

    // 5. Device Information
    const devRows = [
      ["Camera", ex.camera],
      ["Lens", ex.lens],
      ["Lens Make", ex.lensMake],
      ["Focal Length", ex.focalLength],
      ["35mm Equivalent", ex.focalLength35],
      ["Max Aperture", ex.maxAperture],
    ].filter(([, v]) => Boolean(v));
    if (devRows.length) {
      const dSec = createSection("Device Information");
      const dl = document.createElement("dl");
      dl.className = "gallery-viewer-ledger";
      for (const [k, v] of devRows) dl.append(createRow(k, v));
      dSec.append(dl);
      frag.append(dSec);
    }

    // 6. Capture Mode
    const modeRows = [
      ["Exposure Program", ex.exposureProgram],
      ["Exposure Mode", ex.exposureMode],
      ["Metering Mode", ex.meteringMode],
      ["White Balance", ex.whiteBalance],
      ["WB Bias", ex.whiteBalanceBias],
      ["WB Shift (A/B)", ex.wbShiftAB],
      ["WB Shift (G/M)", ex.wbShiftGM],
      ["Flash", ex.flash],
      ["Flash Metering", ex.flashMeteringMode],
      ["Light Source", ex.lightSource],
      ["Scene Capture Type", ex.sceneCaptureType],
    ].filter(([, v]) => Boolean(v));
    if (modeRows.length) {
      const mSec = createSection("Capture Mode");
      const dl = document.createElement("dl");
      dl.className = "gallery-viewer-ledger";
      for (const [k, v] of modeRows) dl.append(createRow(k, v));
      mSec.append(dl);
      frag.append(mSec);
    }

    // 7. Location Information + MiniMap
    const hasCoords = item.latitude != null && item.longitude != null && item.latitude !== "" && item.longitude !== "";
    let miniMapMount = null;
    if (item.city || hasCoords || ex.altitude) {
      const lSec = createSection("Location Information");
      const dl = document.createElement("dl");
      dl.className = "gallery-viewer-ledger";
      if (hasCoords) {
        dl.append(createRow("Latitude", formatLat(item.latitude)));
        dl.append(createRow("Longitude", formatLng(item.longitude)));
      }
      if (ex.altitude) dl.append(createRow("Altitude", ex.altitude));
      if (item.city) dl.append(createRow("City", item.city));
      lSec.append(dl);
      if (hasCoords) {
        const mapLink = document.createElement("a");
        mapLink.className = "gallery-viewer-minimap-link";
        if (mapBase && item.id) {
          mapLink.href = `${mapBase.replace(/\/?$/, "/")}?photo=${encodeURIComponent(item.id)}`;
        } else {
          mapLink.href = `https://maps.apple.com/?ll=${item.latitude},${item.longitude}`;
          mapLink.target = "_blank";
          mapLink.rel = "noopener noreferrer";
        }
        mapLink.setAttribute("aria-label", "Open location on map");
        miniMapMount = document.createElement("div");
        miniMapMount.className = "gallery-viewer-minimap";
        mapLink.append(miniMapMount);
        lSec.append(mapLink);

        const actions = document.createElement("div");
        actions.className = "gallery-viewer-inspector__links";
        if (mapBase && item.id) {
          const siteMap = document.createElement("a");
          siteMap.href = `${mapBase.replace(/\/?$/, "/")}?photo=${encodeURIComponent(item.id)}`;
          siteMap.textContent = "View on Map →";
          actions.append(siteMap);
        }
        const appleMap = document.createElement("a");
        appleMap.href = `https://maps.apple.com/?ll=${item.latitude},${item.longitude}`;
        appleMap.target = "_blank";
        appleMap.rel = "noopener noreferrer";
        appleMap.textContent = "Apple Maps ↗";
        actions.append(appleMap);
        lSec.append(actions);
      }
      frag.append(lSec);
    }

    // 8. Technical Parameters
    const techRows = [
      ["Brightness Value", ex.brightnessValue],
      ["Shutter Speed Value", ex.shutterSpeedValue],
      ["Aperture Value", ex.apertureValue],
      ["Sensing Method", ex.sensingMethod],
      ["Focal Plane Resolution", ex.focalPlaneResolution],
    ].filter(([, v]) => v != null && v !== "");
    if (techRows.length) {
      const tSec = createSection("Technical Parameters");
      const dl = document.createElement("dl");
      dl.className = "gallery-viewer-ledger";
      for (const [k, v] of techRows) dl.append(createRow(k, v));
      tSec.append(dl);
      frag.append(tSec);
    }

    inspectorBody.replaceChildren(frag);
    inspectorRenderedItem = item;
    pendingHeavy = {
      item,
      histCanvas,
      fillToneStats,
      miniMapMount,
      hasCoords,
      lat: Number(item.latitude),
      lng: Number(item.longitude),
    };
    // If histogram is already cached, paint it immediately (<0.2ms) even during drag.
    const cacheKey = item.gridThumb || item.thumbSrc || item.placeholder || "";
    if (cacheKey && histCache.has(cacheKey)) {
      const cached = histCache.get(cacheKey);
      requestAnimationFrame(() => {
        if (histCanvas.isConnected) drawHistogram(histCanvas, cached);
      });
    }
    if (!deferHeavy) {
      requestAnimationFrame(() => flushInspectorHeavy(delayMapMs));
    }
  }

  function clearMobilePhotoLift() {
    if (!photoSlot) return;
    photoSlot.style.removeProperty("--inspector-shift-y");
    photoSlot.style.removeProperty("--inspector-scale");
  }

  function getMobileSheetHeight() {
    const measured = inspector?.offsetHeight || 0;
    const vh = viewer.clientHeight || window.innerHeight;
    // Subtract the 32px overscroll skirt used for upward rubber-banding.
    return measured > 110 ? measured - 32 : Math.round(vh * 0.56);
  }

  function computeMobilePhotoLift(sheetHeight = getMobileSheetHeight()) {
    if (!isMobileViewport() || !stage || !photoFrame) return { shiftY: 0, scale: 1 };
    const stageRect = stage.getBoundingClientRect();
    const frameW = photoFrame.offsetWidth || 0;
    const frameH = photoFrame.offsetHeight || 0;
    if (stageRect.height < 10 || frameH < 10 || frameW < 10) return { shiftY: 0, scale: 1 };

    const viewerRect = viewer.getBoundingClientRect();
    const viewerBottom = viewerRect.height > 10 ? viewerRect.bottom : window.innerHeight;
    const toolbarBottom = toolbarEl ? toolbarEl.getBoundingClientRect().bottom : stageRect.top + 48;
    const topInset = Math.max(toolbarBottom + 10, stageRect.top + 12);
    const sheetTop = viewerBottom - sheetHeight;
    const bottomInset = Math.max(topInset + 64, sheetTop - 12);
    const availH = Math.max(64, bottomInset - topInset);

    const targetScale = frameH > availH ? clamp(availH / frameH, 0.32, 1) : 1;
    const stageCenterY = stageRect.top + stageRect.height / 2;
    const slotCenterY = (topInset + bottomInset) / 2;
    const shiftY = Math.min(0, slotCenterY - stageCenterY);
    return { shiftY, scale: targetScale };
  }

  function applyMobilePhotoLift(progress, lift = null) {
    if (!photoSlot) return;
    if (!isMobileViewport() || progress <= 0.001) {
      clearMobilePhotoLift();
      return;
    }
    const { shiftY, scale } = lift || computeMobilePhotoLift();
    photoSlot.style.setProperty("--inspector-shift-y", `${(shiftY * progress).toFixed(2)}px`);
    photoSlot.style.setProperty("--inspector-scale", (1 + (scale - 1) * progress).toFixed(4));
  }

  function renderSheetProgress(p) {
    if (!inspector || !isMobileViewport()) return;
    const sh = sheetHeightCache || getMobileSheetHeight();
    const clampedP = clamp(p, 0, 1);
    const overPx = p > 1 ? -rubberband((p - 1) * sh, 48, 0.45) : 0;
    const yPx = p > 1 ? overPx : (1 - clampedP) * sh;
    inspector.style.transform = `translate3d(0, ${yPx.toFixed(2)}px, 0)`;
    applyMobilePhotoLift(clampedP, sheetLiftCache);
    if (strip && !strip.hidden) {
      strip.style.opacity = String(clamp(1 - clampedP * 1.45, 0, 1));
    }
  }

  const sheetLoop = createFrameLoop((dt) => {
    const res = stepSpring(sheetProgress, sheetVel, sheetTarget, dt, {
      damping: sheetSpringDamping,
      response: 0.32,
      epsPos: 0.0015,
      epsVel: 0.008,
    });
    sheetProgress = res.pos;
    sheetVel = res.vel;
    renderSheetProgress(sheetProgress);
    if (!res.settled) return true;

    sheetProgress = sheetTarget;
    sheetVel = 0;
    viewer.classList.remove("is-inspector-dragging");
    if (sheetTarget >= 0.5) {
      inspector.style.transform = "translate3d(0, 0, 0)";
      applyMobilePhotoLift(1, sheetLiftCache);
      strip?.style.removeProperty("opacity");
      flushInspectorHeavy(0);
    } else {
      clearMobilePhotoLift();
      inspector.style.removeProperty("transform");
      strip?.style.removeProperty("opacity");
      if (!inspectorOpen && !inspectorDragState) {
        inspector.hidden = true;
        destroyMiniMap();
        inspectorRenderedItem = null;
      }
    }
    return false;
  });

  function beginInspectorDrag(direction) {
    if (!inspector || !isMobileViewport() || closing) return;
    sheetLoop.stop();
    const wasHidden = inspector.hidden;
    if (wasHidden) {
      inspector.hidden = false;
      sheetProgress = 0;
      sheetVel = 0;
    }
    if (items[active] && inspectorRenderedItem !== items[active]) {
      renderInspector(items[active], { deferHeavy: true });
    }
    sheetHeightCache = getMobileSheetHeight();
    sheetLiftCache = computeMobilePhotoLift(sheetHeightCache);
    inspectorDragState = {
      direction,
      startProgress: sheetProgress,
      sheetHeight: sheetHeightCache,
      lift: sheetLiftCache,
    };
    viewer.classList.add("is-inspector-dragging");
    renderSheetProgress(sheetProgress);
  }

  function moveInspectorDrag(dy) {
    if (!inspectorDragState || !inspector) return;
    const { startProgress, sheetHeight } = inspectorDragState;
    const raw = startProgress - dy / sheetHeight;
    sheetProgress = raw > 1 ? 1 + (raw - 1) : Math.max(0, raw);
    renderSheetProgress(sheetProgress);
  }

  function endInspectorDrag(dy, vyPxPerSec) {
    if (!inspectorDragState || !inspector) return;
    const { sheetHeight } = inspectorDragState;
    inspectorDragState = null;

    const currentClosedPx = (1 - clamp(sheetProgress, 0, 1)) * sheetHeight;
    const projectedClosedPx = currentClosedPx + project(vyPxPerSec, 0.996);
    const shouldOpen = vyPxPerSec < -380
      ? true
      : vyPxPerSec > 380
        ? false
        : projectedClosedPx < sheetHeight * 0.52;

    sheetVel = clamp(-vyPxPerSec / sheetHeight, -18, 18);
    sheetSpringDamping = Math.abs(vyPxPerSec) > 480 ? 0.92 : 1.0;
    setInspector(shouldOpen, { persist: true, fromDrag: true });
  }

  function cancelInspectorDrag() {
    if (!inspectorDragState) return;
    inspectorDragState = null;
    sheetVel = 0;
    sheetSpringDamping = 1.0;
    setInspector(inspectorOpen, { persist: false, fromDrag: true });
  }

  function readInspectorPref() {
    try {
      const saved = sessionStorage.getItem(INSPECTOR_PREF_KEY);
      if (saved === "1") return true;
      if (saved === "0") return false;
    } catch {}
    return window.innerWidth >= 1024;
  }

  function setInspector(open, { persist = false, animate = true, fromDrag = false } = {}) {
    if (!inspector) return;
    const mobile = isMobileViewport();
    const nextOpen = Boolean(open);
    inspectorOpen = nextOpen;
    if (persist) {
      try { sessionStorage.setItem(INSPECTOR_PREF_KEY, inspectorOpen ? "1" : "0"); } catch {}
    }
    inspectorToggle?.setAttribute("aria-expanded", String(inspectorOpen));

    if (!mobile) {
      sheetLoop.stop();
      sheetProgress = inspectorOpen ? 1 : 0;
      sheetVel = 0;
      clearMobilePhotoLift();
      inspector.style.removeProperty("transform");
      strip?.style.removeProperty("opacity");
      inspector.hidden = !inspectorOpen;
      viewer.classList.toggle("has-inspector", inspectorOpen);
      if (inspectorOpen && items[active]) {
        renderInspector(items[active]);
        requestAnimationFrame(fitPhoto);
      } else {
        destroyMiniMap();
        inspectorRenderedItem = null;
        requestAnimationFrame(fitPhoto);
      }
      return;
    }

    sheetLoop.stop();
    if (inspectorOpen) {
      if (zoom.getScale() > 1.02) zoom.reset(false);
      const wasHidden = inspector.hidden;
      inspector.hidden = false;
      if (items[active] && inspectorRenderedItem !== items[active]) {
        renderInspector(items[active], { deferHeavy: animate && !reducedMotion() });
      }
      sheetHeightCache = getMobileSheetHeight();
      sheetLiftCache = computeMobilePhotoLift(sheetHeightCache);
      viewer.classList.add("has-inspector");

      if (!animate || reducedMotion()) {
        sheetProgress = 1;
        sheetVel = 0;
        sheetTarget = 1;
        inspector.style.transform = "translate3d(0, 0, 0)";
        applyMobilePhotoLift(1, sheetLiftCache);
        strip?.style.removeProperty("opacity");
        flushInspectorHeavy(0);
        return;
      }

      if (wasHidden && !fromDrag) {
        sheetProgress = 0;
        sheetVel = 0;
        sheetSpringDamping = 1.0;
        renderSheetProgress(0);
      }
      sheetTarget = 1;
      sheetLoop.start();
    } else {
      viewer.classList.remove("has-inspector");
      if (!animate || reducedMotion() || inspector.hidden) {
        sheetProgress = 0;
        sheetVel = 0;
        sheetTarget = 0;
        clearMobilePhotoLift();
        inspector.style.removeProperty("transform");
        strip?.style.removeProperty("opacity");
        inspector.hidden = true;
        destroyMiniMap();
        inspectorRenderedItem = null;
        return;
      }

      sheetHeightCache = getMobileSheetHeight();
      sheetLiftCache = computeMobilePhotoLift(sheetHeightCache);
      if (!fromDrag) {
        sheetVel = 0;
        sheetSpringDamping = 1.0;
      }
      sheetTarget = 0;
      sheetLoop.start();
    }
  }

  function syncSourceVisibility(el) {
    const next = el?.classList?.contains("gallery-image-link") && el.isConnected ? el : null;
    if (hiddenSourceEl === next) return;
    if (hiddenSourceEl) hiddenSourceEl.style.visibility = "";
    hiddenSourceEl = next;
    if (hiddenSourceEl) hiddenSourceEl.style.visibility = "hidden";
  }

  function sameAspect(a, b) {
    if (!a || !b || a.height < 1 || b.height < 1) return false;
    const ra = a.width / a.height;
    const rb = b.width / b.height;
    return Math.abs(ra - rb) / Math.max(ra, rb) < 0.08;
  }

  function setLoading(pending) {
    clearTimeout(loadingTimer);
    loadingTimer = 0;
    if (!loadingEl) return;
    if (!pending) {
      loadingEl.hidden = true;
      return;
    }
    loadingEl.hidden = true;
    loadingTimer = setTimeout(() => {
      loadingTimer = 0;
      if (viewer.open && !closing) loadingEl.hidden = false;
    }, 360);
  }

  // --- 3-Slide Physical Swipe Carousel ---
  function computePhotoBox(item) {
    const styles = getComputedStyle(stage);
    const availH = Math.max(1, stage.clientHeight - Number.parseFloat(styles.paddingTop) - Number.parseFloat(styles.paddingBottom));
    const ratio = item?.ratio || 1;
    const width = Math.min(stage.clientWidth, availH * ratio);
    return { width, height: width / ratio };
  }

  function createPeerFrame(item, offsetX) {
    if (!item || !photoSlot) return null;
    const { width, height } = computePhotoBox(item);
    const peer = document.createElement("figure");
    peer.className = "gallery-viewer-photo gallery-viewer-peer";
    peer.setAttribute("aria-hidden", "true");
    peer.style.width = `${width}px`;
    peer.style.height = `${height}px`;
    peer.style.transform = `translate3d(${offsetX}px, 0, 0)`;
    if (item.placeholder) {
      peer.style.backgroundImage = `url('${item.placeholder}')`;
      peer.style.backgroundSize = "cover";
      peer.style.backgroundPosition = "center";
    }
    const cached = decodedCache.get(item.src);
    const img = document.createElement("img");
    img.alt = "";
    img.decoding = "async";
    img.src = cached ? item.src : (item.thumbSrc || item.gridThumb || EMPTY_GIF);
    peer.append(img);
    photoSlot.append(peer);
    return peer;
  }

  function applySwipeOffset(x) {
    if (!swipeState) return;
    const { stride, prevPeer, nextPeer } = swipeState;
    photoFrame.style.transform = Math.abs(x) > 0.05 ? `translate3d(${x}px, 0, 0)` : "";
    if (prevPeer) prevPeer.style.transform = `translate3d(${x - stride}px, 0, 0)`;
    if (nextPeer) nextPeer.style.transform = `translate3d(${x + stride}px, 0, 0)`;
  }

  function cleanupSwipePeers() {
    if (!swipeState) return;
    swipeState.prevPeer?.remove();
    swipeState.nextPeer?.remove();
    swipeState = null;
  }

  function finishSwipe() {
    swipeLoop.stop();
    if (!swipeState) return;
    const { commitDir } = swipeState;
    cleanupSwipePeers();
    photoFrame.style.transform = "";
    if (commitDir !== 0) {
      show(active + commitDir, 0, { fromSwipe: true });
    }
  }

  const swipeLoop = createFrameLoop((dt) => {
    if (!swipeState) return false;
    const res = stepSpring(swipeState.offsetX, swipeState.vx, swipeState.targetX, dt, {
      damping: 1.0,
      response: 0.28,
      epsPos: 0.5,
      epsVel: 4,
    });
    swipeState.offsetX = res.pos;
    swipeState.vx = res.vel;
    applySwipeOffset(swipeState.offsetX);
    if (!res.settled) return true;
    finishSwipe();
    return false;
  });

  function startSwipeSession() {
    swipeLoop.stop();
    cleanupSwipePeers();
    const stageW = stage.clientWidth || window.innerWidth;
    const slotScale = inspectorOpen && isMobileViewport() && sheetLiftCache?.scale ? sheetLiftCache.scale : 1;
    const stride = (stageW + SWIPE_GAP) / slotScale;
    const prevPeer = active > 0 ? createPeerFrame(items[active - 1], -stride) : null;
    const nextPeer = active < items.length - 1 ? createPeerFrame(items[active + 1], stride) : null;
    swipeState = { offsetX: 0, vx: 0, stride, slotScale, targetX: 0, commitDir: 0, prevPeer, nextPeer, animating: false };
  }

  function moveSwipeSession(offsetX) {
    if (!swipeState) startSwipeSession();
    if (!swipeState) return;
    swipeState.offsetX = offsetX / swipeState.slotScale;
    applySwipeOffset(swipeState.offsetX);
  }

  function endSwipeSession({ offsetX, velocityX, commitDir }) {
    if (!swipeState) {
      if (commitDir) show(active + commitDir, commitDir);
      return;
    }
    const inv = 1 / swipeState.slotScale;
    swipeState.offsetX = offsetX * inv;
    swipeState.vx = velocityX * inv;
    swipeState.commitDir = commitDir;
    swipeState.targetX = commitDir ? -commitDir * swipeState.stride : 0;
    swipeState.animating = true;
    // Immediately update counter & filmstrip selection on swipe commit for snappy feedback.
    if (commitDir !== 0) {
      const nextIdx = active + commitDir;
      if (nextIdx >= 0 && nextIdx < items.length) {
        if (fields.counter) {
          const pad = Math.max(2, String(items.length).length);
          fields.counter.textContent = `${String(nextIdx + 1).padStart(pad, "0")} / ${String(items.length).padStart(pad, "0")}`;
        }
        syncStrip(nextIdx, true);
      }
    }
    if (reducedMotion()) {
      finishSwipe();
    } else {
      swipeLoop.start();
    }
  }

  function cancelSwipeSession() {
    swipeLoop.stop();
    cleanupSwipePeers();
    photoFrame.style.transform = "";
  }

  function interruptSwipeSession() {
    if (!swipeState) return false;
    if (swipeState.animating) {
      finishSwipe();
      return true;
    }
    cancelSwipeSession();
    return false;
  }

  function cancelAnims() {
    cancelAnimationFrame(enterFrame);
    enterFrame = 0;
    swipeLoop.stop();
    cleanupSwipePeers();
    sheetLoop.stop();
    stepAnim?.cancel();
    stepAnim = null;
    flipAnim?.cancel();
    flipAnim = null;
    clearTimeout(closeFallbackTimer);
    closeFallbackTimer = 0;
    setLoading(false);
  }

  function setChromeVisible(visible) {
    chromeVisible = Boolean(visible);
    viewer.classList.toggle("is-chrome-visible", chromeVisible);
  }

  function updateZoomUi(scale, interactive = false) {
    const zoomed = scale > 1.02;
    if (zoomed) {
      if (isMobileViewport() && interactive) {
        if (inspectorOpen) setInspector(false, { persist: false, animate: true });
        if (chromeVisible) setChromeVisible(false);
      }
      stepAnim?.cancel();
      stepAnim = null;
      if (flipAnim) {
        flipAnim.cancel();
        flipAnim = null;
        viewer.classList.remove("is-flipping");
      }
    }
    if (zoomBadge) {
      if (interactive) {
        zoomBadge.textContent = `${scale.toFixed(1)}x`;
        zoomBadge.classList.add("is-visible");
        clearTimeout(zoomBadgeTimer);
        zoomBadgeTimer = setTimeout(() => zoomBadge.classList.remove("is-visible"), 1150);
      } else if (!zoomed) {
        clearTimeout(zoomBadgeTimer);
        zoomBadge.classList.remove("is-visible");
      }
    }
  }

  const zoom = attachViewerZoom(viewer, stage, photoFrame, {
    onZoomChange: updateZoomUi,
    onSwipeStart: startSwipeSession,
    onSwipeMove: moveSwipeSession,
    onSwipeEnd: endSwipeSession,
    onSwipeCancel: cancelSwipeSession,
    onSwipeInterrupt: interruptSwipeSession,
    onSwipe: (dir) => show(active + dir, dir),
    onDismiss: (pullInfo) => requestClose(pullInfo),
    onTap: () => {
      if (!isMobileViewport()) return;
      if (inspectorOpen) {
        setInspector(false, { persist: true });
      } else {
        setChromeVisible(!chromeVisible);
      }
    },
    canSwipe: (dir) => active + dir >= 0 && active + dir < items.length,
    canInspectorGesture: () => Boolean(inspector) && isMobileViewport(),
    isInspectorOpen: () => inspectorOpen,
    onInspectorDragStart: (direction) => beginInspectorDrag(direction),
    onInspectorDragMove: (dy) => moveInspectorDrag(dy),
    onInspectorDragEnd: (dy, vy) => endInspectorDrag(dy, vy),
    onInspectorDragCancel: () => cancelInspectorDrag(),
  });

  function fitPhoto() {
    const item = items[active];
    if (!viewer.open || !item) return;
    const { width, height } = computePhotoBox(item);
    photoFrame.style.width = `${width}px`;
    photoFrame.style.height = `${height}px`;
    if (inspectorOpen && isMobileViewport() && !inspectorDragState && !sheetLoop.isRunning()) {
      sheetHeightCache = getMobileSheetHeight();
      sheetLiftCache = computeMobilePhotoLift(sheetHeightCache);
      applyMobilePhotoLift(1, sheetLiftCache);
    } else if (!isMobileViewport()) {
      clearMobilePhotoLift();
    }
    zoom.reclamp();
  }
  new ResizeObserver(fitPhoto).observe(stage);

  function mountThumbImage(btn) {
    const src = btn?.dataset.thumbSrc;
    if (!src || btn.querySelector("img")) return;
    delete btn.dataset.thumbSrc;
    const img = document.createElement("img");
    img.src = src;
    img.alt = "";
    img.decoding = "async";
    img.onload = () => img.classList.add("is-loaded");
    if (img.complete && img.naturalWidth > 1) img.classList.add("is-loaded");
    btn.append(img);
  }

  function observeStrip() {
    stripObserver?.disconnect();
    stripObserver = null;
    if (!strip || strip.hidden || !stripButtons.length) return;
    if (typeof IntersectionObserver !== "function") {
      stripButtons.forEach(mountThumbImage);
      return;
    }
    stripObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          mountThumbImage(entry.target);
          stripObserver?.unobserve(entry.target);
        }
      },
      { root: strip, rootMargin: "0px 320px" },
    );
    for (const btn of stripButtons) if (btn.dataset.thumbSrc) stripObserver.observe(btn);
  }

  function buildStrip() {
    stripObserver?.disconnect();
    stripObserver = null;
    stripButtons = [];
    activeThumb = null;
    if (!strip) return;
    if (items.length <= 1) {
      strip.hidden = true;
      strip.replaceChildren();
      return;
    }
    const frag = document.createDocumentFragment();
    items.forEach((item, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gallery-viewer-thumb";
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", "false");
      btn.setAttribute("aria-label", item.title || `Photograph ${index + 1}`);
      if (item.title) btn.title = item.title;
      btn.dataset.stripIndex = String(index);
      btn.style.aspectRatio = String(clamp(item.ratio || 1.33, 0.65, 1.85));
      if (item.placeholder) btn.style.backgroundImage = `url('${item.placeholder}')`;
      const thumbSrc = item.thumbSrc || item.gridThumb || "";
      if (thumbSrc) btn.dataset.thumbSrc = thumbSrc;
      stripButtons.push(btn);
      frag.append(btn);
    });
    strip.replaceChildren(frag);
    strip.hidden = false;
  }

  function syncStrip(index, smooth) {
    if (!strip || strip.hidden) return;
    const nextThumb = stripButtons[index] || null;
    if (activeThumb && activeThumb !== nextThumb) activeThumb.setAttribute("aria-selected", "false");
    activeThumb = nextThumb;
    if (!nextThumb) return;
    nextThumb.setAttribute("aria-selected", "true");
    for (let i = Math.max(0, index - 4); i <= Math.min(stripButtons.length - 1, index + 4); i += 1) {
      mountThumbImage(stripButtons[i]);
    }
    nextThumb.scrollIntoView({ block: "nearest", inline: "center", behavior: smooth && !reducedMotion() ? "smooth" : "instant" });
  }

  strip?.addEventListener("click", (event) => {
    if (Date.now() < suppressStripClickUntil) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const btn = event.target.closest("[data-strip-index]");
    if (!btn) return;
    const index = Number(btn.dataset.stripIndex);
    if (!Number.isFinite(index) || index === active) return;
    show(index, index > active ? 1 : -1);
  });

  strip?.addEventListener("wheel", (event) => {
    if (!strip || strip.hidden) return;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (!delta) return;
    event.preventDefault();
    strip.scrollLeft += delta;
  }, { passive: false });

  function resolveReturnTarget() {
    const entryEl = items[active]?.sourceEntry?.element;
    if (entryEl?.isConnected) return entryEl.querySelector(".gallery-image-link") || entryEl;
    return trigger?.isConnected ? trigger : null;
  }

  function requestClose(pullInfo = null) {
    if (!viewer.open || closing) return;
    closing = true;
    cancelAnims();

    if (reducedMotion() || typeof photoFrame.animate !== "function") {
      syncSourceVisibility(null);
      viewer.close();
      return;
    }

    const fromTransform = pullInfo
      ? `translate3d(${pullInfo.x}px, ${pullInfo.y}px, 0) scale(${pullInfo.scale})`
      : getComputedStyle(photoFrame).transform;
    const targetEl = resolveReturnTarget();
    const targetRect = zoom.getScale() <= 1.05 && !(isMobileViewport() && inspectorOpen) ? visibleRectOf(targetEl) : null;
    photoFrame.style.transform = "";
    const baseRect = photoFrame.getBoundingClientRect();
    const startTransform = fromTransform && fromTransform !== "none" ? fromTransform : "translate3d(0, 0, 0) scale(1)";

    viewer.classList.remove("is-entering");
    viewer.classList.add("is-closing", "is-flipping");
    const finish = () => {
      clearTimeout(closeFallbackTimer);
      closeFallbackTimer = 0;
      syncSourceVisibility(null);
      if (viewer.open) viewer.close();
    };

    if (targetRect && baseRect.width > 1) {
      const matched = sameAspect(targetRect, baseRect);
      if (matched) syncSourceVisibility(targetEl);
      else syncSourceVisibility(null);
      const dx = targetRect.left + targetRect.width / 2 - (baseRect.left + baseRect.width / 2);
      const dy = targetRect.top + targetRect.height / 2 - (baseRect.top + baseRect.height / 2);
      const s = clamp(matched ? targetRect.width / baseRect.width : Math.min(targetRect.width / baseRect.width, targetRect.height / baseRect.height), 0.08, 2);
      // Compositor-only transform + opacity (zero box-shadow paint!).
      flipAnim = photoFrame.animate(
        [
          { transform: startTransform, opacity: 1 },
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${s})`, opacity: matched ? 1 : 0 },
        ],
        { duration: pullInfo ? 230 : 250, easing: EASE_FLIP_CLOSE, fill: "forwards" },
      );
      closeFallbackTimer = setTimeout(finish, 300);
    } else {
      syncSourceVisibility(null);
      const endX = pullInfo ? pullInfo.x + clamp(pullInfo.vx * 0.12, -160, 160) : 0;
      const endY = pullInfo ? pullInfo.y + clamp(Math.max(120, pullInfo.vy * 0.15), 120, 340) : 14;
      const endS = pullInfo ? Math.max(0.62, pullInfo.scale * 0.88) : 0.95;
      flipAnim = photoFrame.animate(
        [
          { transform: startTransform, opacity: 1 },
          { transform: `translate3d(${endX}px, ${endY}px, 0) scale(${endS})`, opacity: 0 },
        ],
        { duration: pullInfo ? 190 : 175, easing: EASE_FLIP_CLOSE, fill: "forwards" },
      );
      closeFallbackTimer = setTimeout(finish, 240);
    }
    flipAnim.onfinish = finish;
  }

  function show(index, dir = 0, { fromSwipe = false } = {}) {
    if (index < 0 || index >= items.length || closing) return;
    active = index;
    const token = ++showToken;
    stepAnim?.cancel();
    stepAnim = null;
    if (flipAnim) {
      flipAnim.cancel();
      flipAnim = null;
      viewer.classList.remove("is-flipping");
    }
    zoom.reset(false);
    const item = items[index];
    if (viewer.open) syncSourceVisibility(resolveReturnTarget());
    onShow?.(item);

    if (item.placeholder) {
      // Pre-blurred 32x32 ambient texture cached in JS => zero fullscreen CSS blur GPU pass!
      getAmbientBackdrop(item.placeholder).then(({ color, blurUrl }) => {
        if (items[active] !== item) return;
        if (backdropEl) backdropEl.style.backgroundImage = blurUrl ? `url('${blurUrl}')` : `url('${item.placeholder}')`;
        if (color) viewer.style.setProperty("--viewer-ambient", color);
        else viewer.style.removeProperty("--viewer-ambient");
      });
    } else {
      if (backdropEl) backdropEl.style.backgroundImage = "none";
      viewer.style.removeProperty("--viewer-ambient");
    }

    const cached = decodedCache.get(item.src);
    if (cached) {
      setLoading(false);
      const readyImg = cached.img.cloneNode(false);
      readyImg.alt = item.title;
      photoFrame.style.backgroundImage = "none";
      photoFrame.querySelector("img")?.remove();
      photoFrame.prepend(readyImg);
      if (cached.ratio) item.ratio = cached.ratio;
      onLoad?.(item, readyImg);
    } else {
      const preview = new Image();
      preview.alt = item.title;
      photoFrame.style.backgroundImage = item.placeholder ? `url('${item.placeholder}')` : "none";
      photoFrame.style.backgroundSize = "cover";
      photoFrame.style.backgroundPosition = "center";
      preview.src = item.thumbSrc || item.gridThumb || EMPTY_GIF;
      photoFrame.querySelector("img")?.remove();
      photoFrame.prepend(preview);

      const image = new Image();
      image.alt = item.title;
      image.decoding = "async";
      setLoading(true);
      image.onload = async () => {
        try { await image.decode(); } catch {
          if (token === showToken && photoFrame.querySelector("img") === preview) setLoading(false);
          return;
        }
        const ratio = image.naturalWidth > 1 && image.naturalHeight > 1 ? image.naturalWidth / image.naturalHeight : 0;
        if (ratio) cacheDecodedImage(item.src, image, ratio);
        if (token === showToken && photoFrame.querySelector("img") === preview) {
          setLoading(false);
          preview.replaceWith(image);
          photoFrame.style.backgroundImage = "none";
          if (ratio) {
            item.ratio = ratio;
            fitPhoto();
          }
        }
        onLoad?.(item, image);
      };
      image.onerror = () => {
        if (token === showToken && photoFrame.querySelector("img") === preview) setLoading(false);
      };
      image.src = item.src;
    }

    if (fields.title) fields.title.textContent = item.title;
    if (fields.meta) {
      const locPart = item.albumUrl ? item.city : item.location;
      const parts = [item.date, locPart].filter(Boolean);
      fields.meta.textContent = parts.join(" · ");
      fields.meta.hidden = !parts.length;
    }
    if (fields.album) {
      const hasAlbum = Boolean(item.albumUrl && item.albumTitle);
      fields.album.hidden = !hasAlbum;
      if (hasAlbum) {
        fields.album.href = item.albumUrl;
        fields.album.textContent = `${item.albumTitle} ↗`;
      }
    }
    if (fields.dimensions) {
      fields.dimensions.textContent = item.dimensions || "";
      fields.dimensions.hidden = !item.dimensions;
    }
    if (fields.original) fields.original.href = item.original || item.src;
    if (fields.counter) {
      const pad = Math.max(2, String(items.length).length);
      fields.counter.textContent = `${String(index + 1).padStart(pad, "0")} / ${String(items.length).padStart(pad, "0")}`;
    }
    if (fields.map) {
      const hasCoords = item.latitude != null && item.longitude != null && item.latitude !== "" && item.longitude !== "";
      fields.map.hidden = !hasCoords;
      if (hasCoords) {
        if (mapBase && item.id) {
          fields.map.href = `${mapBase.replace(/\/?$/, "/")}?photo=${encodeURIComponent(item.id)}`;
          fields.map.removeAttribute("target");
          fields.map.removeAttribute("rel");
          fields.map.textContent = "Map →";
        } else {
          fields.map.href = `https://maps.apple.com/?ll=${item.latitude},${item.longitude}`;
          fields.map.setAttribute("target", "_blank");
          fields.map.setAttribute("rel", "noopener noreferrer");
          fields.map.textContent = "Map ↗";
        }
      }
    }
    const atStart = index === 0;
    const atEnd = index === items.length - 1;
    if (previousEdge) previousEdge.disabled = atStart;
    if (nextEdge) nextEdge.disabled = atEnd;
    updateZoomUi(1);
    fitPhoto();
    syncStrip(index, dir !== 0 || fromSwipe);
    if (inspectorOpen) renderInspector(item, { delayMapMs: 160 });

    if (dir && !fromSwipe && viewer.open && !reducedMotion() && typeof photoFrame.animate === "function") {
      stepAnim = photoFrame.animate(
        [
          { opacity: 0.4, transform: `translate3d(${dir * 22}px, 0, 0)` },
          { opacity: 1, transform: "translate3d(0, 0, 0)" },
        ],
        { duration: 200, easing: EASE_OUT },
      );
      stepAnim.onfinish = () => { stepAnim = null; };
    }

    // Prioritize immediate neighbors, then look ahead ±2 on idle so fast swipes stay instant.
    preloadIndex(index + 1);
    preloadIndex(index - 1);
    requestAnimationFrame(() => {
      if (token !== showToken) return;
      preloadIndex(index + 2);
      preloadIndex(index - 2);
    });
  }

  previousEdge?.addEventListener("click", () => show(active - 1, -1));
  nextEdge?.addEventListener("click", () => show(active + 1, 1));
  zoomBadge?.addEventListener("click", () => zoom.reset(true));
  inspectorToggle?.addEventListener("click", () => setInspector(!inspectorOpen, { persist: true }));
  inspectorClose?.addEventListener("click", () => setInspector(false, { persist: true }));
  closeBtn?.addEventListener("click", () => requestClose());

  stage?.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch" || event.target.closest("a, button")) {
      backdropDown = null;
      return;
    }
    const eligible = isMobileViewport() ? zoom.getScale() <= 1.02 : event.target === stage && zoom.getScale() <= 1.02;
    backdropDown = eligible ? { x: event.clientX, y: event.clientY } : null;
  }, { capture: true });
  stage?.addEventListener("click", (event) => {
    const start = backdropDown;
    backdropDown = null;
    if (!start || zoom.getScale() > 1.02) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) return;
    if (isMobileViewport()) {
      if (inspectorOpen) setInspector(false, { persist: true });
      else setChromeVisible(!chromeVisible);
      return;
    }
    requestClose();
  });

  // Mobile gesture 1: swipe up from the bottom filmstrip to summon the inspector sheet.
  if (strip && inspector) {
    let stripGesture = null;
    const stripVel = createVelocityTracker(90);

    strip.addEventListener("touchstart", (event) => {
      if (!isMobileViewport() || inspectorOpen || event.touches.length !== 1) return;
      const t = event.touches[0];
      stripVel.reset();
      stripVel.push(t.clientX, t.clientY);
      stripGesture = { source: "touch", touchId: t.identifier, x: t.clientX, y: t.clientY, lockY: t.clientY, locked: false, horizontal: false };
    }, { passive: true });
    strip.addEventListener("touchmove", (event) => {
      if (!stripGesture || stripGesture.source !== "touch") return;
      if (event.touches.length > 1) {
        if (stripGesture.locked) cancelInspectorDrag();
        stripGesture = null;
        return;
      }
      const t = findTouchById(event.touches, stripGesture.touchId);
      if (!t) return;
      const dx = t.clientX - stripGesture.x;
      const dy = t.clientY - stripGesture.y;
      if (!stripGesture.locked && !stripGesture.horizontal) {
        if (dy < -2 && -dy >= Math.abs(dx)) {
          if (event.cancelable) event.preventDefault();
        }
        if (Math.hypot(dx, dy) < 6) return;
        if (dy < 0 && -dy > Math.abs(dx) * 1.05) {
          stripGesture.locked = true;
          stripGesture.lockY = t.clientY;
          beginInspectorDrag("open");
        } else {
          stripGesture.horizontal = true;
          return;
        }
      }
      if (!stripGesture.locked) return;
      if (event.cancelable) event.preventDefault();
      stripVel.push(t.clientX, t.clientY);
      moveInspectorDrag(t.clientY - stripGesture.lockY);
    }, { passive: false });
    const endStripTouch = (event) => {
      if (!stripGesture || stripGesture.source !== "touch") return;
      const t = findTouchById(event.changedTouches, stripGesture.touchId);
      if (!t) return;
      const g = stripGesture;
      stripGesture = null;
      if (!g.locked) return;
      suppressStripClickUntil = Date.now() + 360;
      const { vy } = event.type === "touchend" ? stripVel.get() : { vy: 0 };
      endInspectorDrag(t.clientY - g.lockY, vy);
    };
    strip.addEventListener("touchend", endStripTouch, { passive: true });
    strip.addEventListener("touchcancel", endStripTouch, { passive: true });

    // Mouse/pen fallback on narrow viewports (<900px)
    strip.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "touch" || event.button !== 0 || !isMobileViewport() || inspectorOpen) return;
      stripVel.reset();
      stripVel.push(event.clientX, event.clientY);
      stripGesture = { source: "pointer", id: event.pointerId, x: event.clientX, y: event.clientY, lockY: event.clientY, locked: false, horizontal: false };
      strip.setPointerCapture?.(event.pointerId);
    });
    strip.addEventListener("pointermove", (event) => {
      if (!stripGesture || stripGesture.source !== "pointer" || stripGesture.id !== event.pointerId) return;
      const dx = event.clientX - stripGesture.x;
      const dy = event.clientY - stripGesture.y;
      if (!stripGesture.locked && !stripGesture.horizontal) {
        if (Math.hypot(dx, dy) < 6) return;
        if (dy < 0 && -dy > Math.abs(dx) * 1.05) {
          stripGesture.locked = true;
          stripGesture.lockY = event.clientY;
          beginInspectorDrag("open");
        } else {
          stripGesture.horizontal = true;
          return;
        }
      }
      if (!stripGesture.locked) return;
      stripVel.push(event.clientX, event.clientY);
      moveInspectorDrag(event.clientY - stripGesture.lockY);
    });
    const endStripPointer = (event) => {
      if (!stripGesture || stripGesture.source !== "pointer" || stripGesture.id !== event.pointerId) return;
      const g = stripGesture;
      stripGesture = null;
      if (strip.hasPointerCapture?.(event.pointerId)) strip.releasePointerCapture(event.pointerId);
      if (!g.locked) return;
      suppressStripClickUntil = Date.now() + 360;
      const { vy } = event.type === "pointerup" ? stripVel.get() : { vy: 0 };
      endInspectorDrag(event.clientY - g.lockY, vy);
    };
    strip.addEventListener("pointerup", endStripPointer);
    strip.addEventListener("pointercancel", endStripPointer);
  }

  // Mobile gesture 2: swipe down on the inspector header or body (with seamless scroll-top handoff + mid-flight grab).
  if (inspector) {
    let sheetGesture = null;
    const sheetVel = createVelocityTracker(90);

    inspector.addEventListener("touchstart", (event) => {
      if (!isMobileViewport() || inspector.hidden || event.touches.length !== 1) return;
      if (event.target.closest("a, button")) return;
      const t = event.touches[0];
      const inHeader = Boolean(inspectorHead?.contains(event.target));
      const midFlight = sheetLoop.isRunning();
      sheetVel.reset();
      sheetVel.push(t.clientX, t.clientY);
      sheetGesture = {
        source: "touch",
        touchId: t.identifier,
        x: t.clientX,
        y: t.clientY,
        lastY: t.clientY,
        lockY: t.clientY,
        inHeader,
        midFlight,
        locked: false,
        rejected: false,
      };
      // Catch a closing/opening sheet immediately under the finger!
      if (midFlight) {
        sheetGesture.locked = true;
        sheetGesture.lockY = t.clientY;
        beginInspectorDrag("close");
      }
    }, { passive: true });

    inspector.addEventListener("touchmove", (event) => {
      if (!sheetGesture || sheetGesture.source !== "touch") return;
      if (event.touches.length > 1) {
        if (sheetGesture.locked) cancelInspectorDrag();
        sheetGesture = null;
        return;
      }
      const t = findTouchById(event.touches, sheetGesture.touchId);
      if (!t) return;
      const dx = t.clientX - sheetGesture.x;
      const dy = t.clientY - sheetGesture.y;
      const stepY = t.clientY - sheetGesture.lastY;
      sheetGesture.lastY = t.clientY;

      if (!sheetGesture.locked && !sheetGesture.rejected) {
        const bodyAtTop = !inspectorBody || inspectorBody.scrollTop <= 1;
        if (sheetGesture.inHeader || bodyAtTop) {
          if (dy > 0 && dy >= Math.abs(dx)) {
            if (event.cancelable) event.preventDefault();
            if (dy >= 4) {
              sheetGesture.locked = true;
              sheetGesture.lockY = t.clientY;
              beginInspectorDrag("close");
            } else {
              return;
            }
          } else if (sheetGesture.inHeader && dy < -4 && -dy >= Math.abs(dx)) {
            // Subtle upward rubber-band when tugging the header upward.
            if (event.cancelable) event.preventDefault();
            sheetGesture.locked = true;
            sheetGesture.lockY = t.clientY;
            beginInspectorDrag("close");
          } else if (dy < -3 || Math.abs(dx) > 8) {
            sheetGesture.rejected = true;
            return;
          } else {
            return;
          }
        } else {
          // Body is currently scrolled down: allow native scroll, and seamlessly hand off if scrollTop reaches 0.
          if (stepY > 0 && inspectorBody && inspectorBody.scrollTop <= 0 && event.cancelable) {
            event.preventDefault();
            sheetGesture.locked = true;
            sheetGesture.lockY = t.clientY;
            sheetVel.reset();
            sheetVel.push(t.clientX, t.clientY);
            beginInspectorDrag("close");
          } else {
            return;
          }
        }
      }
      if (!sheetGesture.locked) return;
      if (event.cancelable) event.preventDefault();
      sheetVel.push(t.clientX, t.clientY);
      moveInspectorDrag(t.clientY - sheetGesture.lockY);
    }, { passive: false });

    const endSheetTouch = (event) => {
      if (!sheetGesture || sheetGesture.source !== "touch") return;
      const t = findTouchById(event.changedTouches, sheetGesture.touchId);
      if (!t) return;
      const g = sheetGesture;
      sheetGesture = null;
      if (!g.locked) return;
      const { vy } = event.type === "touchend" ? sheetVel.get() : { vy: 0 };
      endInspectorDrag(t.clientY - g.lockY, vy);
    };
    inspector.addEventListener("touchend", endSheetTouch, { passive: true });
    inspector.addEventListener("touchcancel", endSheetTouch, { passive: true });

    // Mouse/pen fallback on narrow viewports (<900px)
    inspector.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "touch" || event.button !== 0 || !isMobileViewport() || inspector.hidden) return;
      if (event.target.closest("a, button")) return;
      const inHeader = Boolean(inspectorHead?.contains(event.target));
      const atTop = !inspectorBody || inspectorBody.scrollTop <= 1;
      if (!inHeader && !atTop && !sheetLoop.isRunning()) return;
      sheetVel.reset();
      sheetVel.push(event.clientX, event.clientY);
      sheetGesture = { source: "pointer", id: event.pointerId, x: event.clientX, y: event.clientY, lockY: event.clientY, inHeader, locked: false, rejected: false };
      inspector.setPointerCapture?.(event.pointerId);
      if (sheetLoop.isRunning()) {
        sheetGesture.locked = true;
        beginInspectorDrag("close");
      }
    });
    inspector.addEventListener("pointermove", (event) => {
      if (!sheetGesture || sheetGesture.source !== "pointer" || sheetGesture.id !== event.pointerId) return;
      const dx = event.clientX - sheetGesture.x;
      const dy = event.clientY - sheetGesture.y;
      if (!sheetGesture.locked && !sheetGesture.rejected) {
        if (Math.hypot(dx, dy) < 5) return;
        const bodyAtTop = !inspectorBody || inspectorBody.scrollTop <= 1;
        if (dy > 0 && dy > Math.abs(dx) * 1.05 && (sheetGesture.inHeader || bodyAtTop)) {
          sheetGesture.locked = true;
          sheetGesture.lockY = event.clientY;
          beginInspectorDrag("close");
        } else {
          sheetGesture.rejected = true;
          return;
        }
      }
      if (!sheetGesture.locked) return;
      sheetVel.push(event.clientX, event.clientY);
      moveInspectorDrag(event.clientY - sheetGesture.lockY);
    });
    const endSheetPointer = (event) => {
      if (!sheetGesture || sheetGesture.source !== "pointer" || sheetGesture.id !== event.pointerId) return;
      const g = sheetGesture;
      sheetGesture = null;
      if (inspector.hasPointerCapture?.(event.pointerId)) inspector.releasePointerCapture(event.pointerId);
      if (!g.locked) return;
      const { vy } = event.type === "pointerup" ? sheetVel.get() : { vy: 0 };
      endInspectorDrag(event.clientY - g.lockY, vy);
    };
    inspector.addEventListener("pointerup", endSheetPointer);
    inspector.addEventListener("pointercancel", endSheetPointer);
  }

  window.visualViewport?.addEventListener("resize", () => {
    if (viewer.open && inspectorOpen && isMobileViewport() && !inspectorDragState && !sheetLoop.isRunning()) {
      fitPhoto();
    }
  }, { passive: true });

  viewer.addEventListener("cancel", (event) => {
    if (reducedMotion() || typeof photoFrame.animate !== "function") return;
    event.preventDefault();
    requestClose();
  });

  viewer.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const dir = event.key === "ArrowLeft" ? -1 : 1;
      show(active + dir, dir);
    } else if (event.key === "Home") {
      event.preventDefault();
      if (active !== 0) show(0, -1);
    } else if (event.key === "End") {
      event.preventDefault();
      if (active !== items.length - 1) show(items.length - 1, 1);
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoom.zoomBy(1.5);
    } else if (event.key === "-") {
      event.preventDefault();
      zoom.zoomBy(1 / 1.5);
    } else if (event.key === "0") {
      event.preventDefault();
      zoom.reset(true);
    } else if (event.key === "i" || event.key === "I") {
      event.preventDefault();
      setInspector(!inspectorOpen, { persist: true });
    }
  });

  viewer.addEventListener("close", () => {
    const focusTarget = resolveReturnTarget() || trigger;
    const shouldFocus = restoreFocusOnClose;
    restoreFocusOnClose = false;
    closing = false;
    showToken += 1;
    cancelAnims();
    inspectorDragState = null;
    inspectorRenderedItem = null;
    pendingHeavy = null;
    sheetProgress = 0;
    sheetVel = 0;
    sheetTarget = 0;
    clearTimeout(zoomBadgeTimer);
    zoomBadge?.classList.remove("is-visible");
    syncSourceVisibility(null);
    setInspector(false, { animate: false });
    setChromeVisible(false);
    clearMobilePhotoLift();
    inspector?.style.removeProperty("transform");
    strip?.style.removeProperty("opacity");
    if (backdropEl) backdropEl.style.backgroundImage = "none";
    backdropDown = null;
    viewer.classList.remove("is-entering", "is-closing", "is-flipping", "is-dragging", "is-inspector-dragging", "is-chrome-visible");
    viewer.style.removeProperty("--viewer-drag-alpha");
    viewer.style.removeProperty("--viewer-ambient");
    zoom.reset(false);
    photoFrame.querySelector("img")?.remove();
    stripObserver?.disconnect();
    stripObserver = null;
    strip?.replaceChildren();
    stripButtons = [];
    activeThumb = null;
    if (shouldFocus) focusTarget?.focus({ preventScroll: true });
    else if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur?.();
    trigger = null;
    onClose?.();
  });

  return {
    open(list, index = 0, triggerEl = null) {
      if (!list?.length) return;
      closing = false;
      cancelAnims();
      viewer.classList.remove("is-closing", "is-flipping", "is-dragging", "is-inspector-dragging");
      viewer.style.removeProperty("--viewer-drag-alpha");
      inspector?.style.removeProperty("transform");
      strip?.style.removeProperty("opacity");
      const fromRect = visibleRectOf(triggerEl);
      restoreFocusOnClose = Boolean(triggerEl?.matches?.(":focus-visible"));
      items = list;
      trigger = triggerEl;
      const startIndex = Math.max(0, Math.min(index, list.length - 1));
      buildStrip();
      show(startIndex, 0);

      const animateOpen = !reducedMotion();
      const canFlip = Boolean(fromRect && animateOpen && typeof photoFrame.animate === "function");
      if (animateOpen) viewer.classList.add("is-entering");
      if (canFlip) viewer.classList.add("is-flipping");
      setChromeVisible(false);
      setInspector(isMobileViewport() ? false : readInspectorPref(), { animate: false });
      if (!viewer.open) viewer.showModal();
      fitPhoto();
      syncStrip(startIndex, false);
      observeStrip();

      if (canFlip) {
        const toRect = photoFrame.getBoundingClientRect();
        if (toRect.width > 1) {
          const matched = sameAspect(fromRect, toRect);
          if (matched) syncSourceVisibility(triggerEl);
          const dx = fromRect.left + fromRect.width / 2 - (toRect.left + toRect.width / 2);
          const dy = fromRect.top + fromRect.height / 2 - (toRect.top + toRect.height / 2);
          const s = clamp(matched ? fromRect.width / toRect.width : Math.min(fromRect.width / toRect.width, fromRect.height / toRect.height), 0.08, 2);
          // Compositor-only transform + opacity (zero box-shadow paint!).
          flipAnim = photoFrame.animate(
            [
              { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${s})`, opacity: matched ? 1 : 0.45 },
              { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
            ],
            { duration: 300, easing: EASE_FLIP_OPEN },
          );
          flipAnim.onfinish = () => {
            flipAnim = null;
            viewer.classList.remove("is-flipping");
          };
        } else {
          viewer.classList.remove("is-flipping");
        }
      }
      if (animateOpen) {
        void viewer.offsetWidth;
        enterFrame = requestAnimationFrame(() => {
          enterFrame = 0;
          viewer.classList.remove("is-entering");
        });
      }
    },
    isOpen: () => viewer.open,
  };
}
