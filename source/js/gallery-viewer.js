import { createExifIcon } from "./gallery-icons.js";
import { attachViewerZoom } from "./gallery-zoom.js";
import { loadScriptOnce, loadStyleOnce } from "./main.js";

const EMPTY_GIF = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
const LIGHT_MAP_STYLE = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";
const DARK_MAP_STYLE = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";
const INSPECTOR_PREF_KEY = "gnix:viewer-inspector";
const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_FLIP_OPEN = "cubic-bezier(0.2, 0.9, 0.25, 1)";
const EASE_FLIP_CLOSE = "cubic-bezier(0.22, 1, 0.36, 1)";
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

const ambientCache = new Map();
let ambientCtx = null;

function sampleAmbientColor(placeholder) {
  if (!placeholder) return Promise.resolve("");
  if (ambientCache.has(placeholder)) return Promise.resolve(ambientCache.get(placeholder));
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      try {
        if (!ambientCtx) {
          const canvas = document.createElement("canvas");
          canvas.width = 8;
          canvas.height = 8;
          ambientCtx = canvas.getContext("2d", { willReadFrequently: true });
        }
        if (!ambientCtx) return resolve("");
        ambientCtx.clearRect(0, 0, 8, 8);
        ambientCtx.drawImage(img, 0, 0, 8, 8);
        const data = ambientCtx.getImageData(0, 0, 8, 8).data;
        let r = 0, g = 0, b = 0, total = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 128) continue;
          const pr = data[i], pg = data[i + 1], pb = data[i + 2];
          const chroma = Math.max(pr, pg, pb) - Math.min(pr, pg, pb);
          const lum = 0.299 * pr + 0.587 * pg + 0.114 * pb;
          const midWeight = 1 - Math.abs(lum - 128) / 170;
          const w = (0.35 + chroma / 110) * Math.max(0.25, midWeight);
          r += pr * w;
          g += pg * w;
          b += pb * w;
          total += w;
        }
        const color = total > 0 ? `rgb(${Math.round(r / total)} ${Math.round(g / total)} ${Math.round(b / total)})` : "";
        ambientCache.set(placeholder, color);
        resolve(color);
      } catch {
        resolve("");
      }
    };
    img.onerror = () => resolve("");
    img.src = placeholder;
  });
}

function visibleRectOf(el) {
  if (!el || !el.isConnected) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return null;
  if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return null;
  return r;
}

export function createGalleryViewer(viewer, { onShow, onLoad, onClose, mapBase } = {}) {
  if (!viewer || typeof viewer.showModal !== "function") return null;

  const backdropEl = viewer.querySelector("[data-viewer-backdrop]");
  const stage = viewer.querySelector("[data-viewer-stage]");
  const photoFrame = viewer.querySelector("[data-viewer-photo]");
  const loadingEl = viewer.querySelector("[data-viewer-loading]");
  const strip = viewer.querySelector("[data-viewer-strip]");
  const inspector = viewer.querySelector("[data-viewer-inspector]");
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
  let histToken = 0;
  let miniMapToken = 0;
  let miniMapInstance = null;
  const histCache = new Map();
  let histCtx = null;
  const preloaded = new Set();
  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  function destroyMiniMap() {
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
      const dark = getComputedStyle(document.documentElement).colorScheme.includes("dark");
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

  function computeHistogramFromImage(img) {
    if (!histCtx) {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      histCtx = c.getContext("2d", { willReadFrequently: true });
    }
    if (!histCtx) return null;
    histCtx.clearRect(0, 0, 128, 128);
    histCtx.drawImage(img, 0, 0, 128, 128);
    const { data } = histCtx.getImageData(0, 0, 128, 128);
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

    const dark = getComputedStyle(document.documentElement).colorScheme.includes("dark");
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

  function renderInspector(item) {
    if (!inspector || !inspectorBody || !item) return;
    destroyMiniMap();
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

    // 2. Capture Parameters (2x2 compact pills with ported camera icons)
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
    requestAnimationFrame(() => {
      loadHistogram(histCanvas, item, fillToneStats);
      if (miniMapMount && hasCoords) mountMiniMap(miniMapMount, Number(item.latitude), Number(item.longitude));
    });
  }

  function readInspectorPref() {
    try {
      const saved = sessionStorage.getItem(INSPECTOR_PREF_KEY);
      if (saved === "1") return true;
      if (saved === "0") return false;
    } catch {}
    return window.innerWidth >= 1024;
  }

  function setInspector(open, { persist = false } = {}) {
    if (!inspector) return;
    inspectorOpen = Boolean(open);
    if (persist) {
      try { sessionStorage.setItem(INSPECTOR_PREF_KEY, inspectorOpen ? "1" : "0"); } catch {}
    }
    inspector.hidden = !inspectorOpen;
    viewer.classList.toggle("has-inspector", inspectorOpen);
    inspectorToggle?.setAttribute("aria-expanded", String(inspectorOpen));
    if (inspectorOpen && items[active]) {
      renderInspector(items[active]);
      requestAnimationFrame(fitPhoto);
    } else {
      destroyMiniMap();
      requestAnimationFrame(fitPhoto);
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

  function cancelAnims() {
    cancelAnimationFrame(enterFrame);
    enterFrame = 0;
    stepAnim?.cancel();
    stepAnim = null;
    flipAnim?.cancel();
    flipAnim = null;
    clearTimeout(closeFallbackTimer);
    closeFallbackTimer = 0;
    setLoading(false);
  }

  function preloadIndex(index) {
    const target = items[index];
    if (!target?.src || preloaded.has(target.src)) return;
    preloaded.add(target.src);
    const img = new Image();
    img.decoding = "async";
    img.src = target.src;
  }

  function updateZoomUi(scale, interactive = false) {
    const zoomed = scale > 1.02;
    if (zoomed) {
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
    onSwipe: (dir) => show(active + dir, dir),
    onDismiss: () => requestClose(),
    canSwipe: (dir) => active + dir >= 0 && active + dir < items.length,
  });

  function fitPhoto() {
    const item = items[active];
    if (!viewer.open || !item) return;
    const styles = getComputedStyle(stage);
    const height = stage.clientHeight - Number.parseFloat(styles.paddingTop) - Number.parseFloat(styles.paddingBottom);
    const ratio = item.ratio || 1;
    const width = Math.min(stage.clientWidth, height * ratio);
    photoFrame.style.width = `${width}px`;
    photoFrame.style.height = `${width / ratio}px`;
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

  function requestClose() {
    if (!viewer.open || closing) return;
    closing = true;
    cancelAnims();

    if (reducedMotion() || typeof photoFrame.animate !== "function") {
      syncSourceVisibility(null);
      viewer.close();
      return;
    }

    const fromTransform = getComputedStyle(photoFrame).transform;
    const viewerShadow = getComputedStyle(photoFrame).boxShadow || "none";
    const targetEl = resolveReturnTarget();
    const targetRect = zoom.getScale() <= 1.05 ? visibleRectOf(targetEl) : null;
    photoFrame.classList.remove("is-animating");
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
      const scale = clamp(matched ? targetRect.width / baseRect.width : Math.min(targetRect.width / baseRect.width, targetRect.height / baseRect.height), 0.08, 2);
      flipAnim = photoFrame.animate(
        [
          { transform: startTransform, boxShadow: viewerShadow, opacity: 1 },
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`, boxShadow: "0 0 0 0 rgb(0 0 0 / 0)", opacity: matched ? 1 : 0 },
        ],
        { duration: 260, easing: EASE_FLIP_CLOSE, fill: "forwards" },
      );
      closeFallbackTimer = setTimeout(finish, 320);
    } else {
      syncSourceVisibility(null);
      flipAnim = photoFrame.animate(
        [
          { transform: startTransform, opacity: 1 },
          { transform: "translate3d(0, 10px, 0) scale(0.95)", opacity: 0 },
        ],
        { duration: 180, easing: EASE_FLIP_CLOSE, fill: "forwards" },
      );
      closeFallbackTimer = setTimeout(finish, 240);
    }
    flipAnim.onfinish = finish;
  }

  function show(index, dir = 0) {
    if (index < 0 || index >= items.length || closing) return;
    active = index;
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

    if (backdropEl) {
      backdropEl.style.backgroundImage = item.placeholder ? `url('${item.placeholder}')` : "none";
    }
    if (item.placeholder) {
      sampleAmbientColor(item.placeholder).then((color) => {
        if (items[active] !== item) return;
        if (color) viewer.style.setProperty("--viewer-ambient", color);
        else viewer.style.removeProperty("--viewer-ambient");
      });
    } else {
      viewer.style.removeProperty("--viewer-ambient");
    }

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
      try {
        await image.decode();
      } catch {
        if (photoFrame.querySelector("img") === preview) setLoading(false);
        return;
      }
      if (photoFrame.querySelector("img") === preview) {
        setLoading(false);
        preview.replaceWith(image);
        photoFrame.style.backgroundImage = "none";
        if (image.naturalWidth > 1 && image.naturalHeight > 1) {
          item.ratio = image.naturalWidth / image.naturalHeight;
          fitPhoto();
        }
      }
      onLoad?.(item, image);
    };
    image.onerror = () => {
      if (photoFrame.querySelector("img") === preview) setLoading(false);
    };
    image.src = item.src;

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
    syncStrip(index, dir !== 0);
    if (inspectorOpen) renderInspector(item);

    if (dir && viewer.open && !reducedMotion() && typeof photoFrame.animate === "function") {
      stepAnim = photoFrame.animate(
        [
          { opacity: 0.35, transform: `translate3d(${dir * 18}px, 0, 0)` },
          { opacity: 1, transform: "translate3d(0, 0, 0)" },
        ],
        { duration: 210, easing: EASE_OUT },
      );
      stepAnim.onfinish = () => { stepAnim = null; };
    }
    preloadIndex(index + 1);
    preloadIndex(index - 1);
  }

  previousEdge?.addEventListener("click", () => show(active - 1, -1));
  nextEdge?.addEventListener("click", () => show(active + 1, 1));
  zoomBadge?.addEventListener("click", () => zoom.reset(true));
  inspectorToggle?.addEventListener("click", () => setInspector(!inspectorOpen, { persist: true }));
  inspectorClose?.addEventListener("click", () => setInspector(false, { persist: true }));
  closeBtn?.addEventListener("click", requestClose);

  stage?.addEventListener("pointerdown", (event) => {
    backdropDown = event.target === stage && zoom.getScale() <= 1.02 ? { x: event.clientX, y: event.clientY } : null;
  }, { capture: true });
  stage?.addEventListener("click", (event) => {
    const start = backdropDown;
    backdropDown = null;
    if (!start || zoom.getScale() > 1.02) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) return;
    requestClose();
  });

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
    cancelAnims();
    clearTimeout(zoomBadgeTimer);
    zoomBadge?.classList.remove("is-visible");
    syncSourceVisibility(null);
    setInspector(false);
    if (backdropEl) backdropEl.style.backgroundImage = "none";
    backdropDown = null;
    viewer.classList.remove("is-entering", "is-closing", "is-flipping", "is-dragging");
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
      setInspector(readInspectorPref());
      if (!viewer.open) viewer.showModal();
      fitPhoto();
      syncStrip(startIndex, false);
      observeStrip();

      if (canFlip) {
        const toRect = photoFrame.getBoundingClientRect();
        if (toRect.width > 1) {
          const matched = sameAspect(fromRect, toRect);
          if (matched) syncSourceVisibility(triggerEl);
          const viewerShadow = getComputedStyle(photoFrame).boxShadow || "none";
          const dx = fromRect.left + fromRect.width / 2 - (toRect.left + toRect.width / 2);
          const dy = fromRect.top + fromRect.height / 2 - (toRect.top + toRect.height / 2);
          const scale = clamp(matched ? fromRect.width / toRect.width : Math.min(fromRect.width / toRect.width, fromRect.height / toRect.height), 0.08, 2);
          flipAnim = photoFrame.animate(
            [
              { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`, boxShadow: "0 0 0 0 rgb(0 0 0 / 0)", opacity: matched ? 1 : 0.45 },
              { transform: "translate3d(0, 0, 0) scale(1)", boxShadow: viewerShadow, opacity: 1 },
            ],
            { duration: 320, easing: EASE_FLIP_OPEN },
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
