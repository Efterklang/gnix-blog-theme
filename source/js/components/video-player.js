// <video-player>: YouTube / Bilibili facade (zero iframe/cookies until clicked) + native <video controls> for src=.
let _sheet = null;
const preconnected = new Set();

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
const ICONS = {
  play: svg('<path fill="currentColor" d="M8 5.6v12.8a1.2 1.2 0 0 0 1.84 1.02l10.1-6.4a1.2 1.2 0 0 0 0-2.04l-10.1-6.4A1.2 1.2 0 0 0 8 5.6z"/>'),
  youtube: svg('<path fill="currentColor" d="M21.6 7.2a2.5 2.5 0 0 0-1.77-1.77C18.27 5 12 5 12 5s-6.27 0-7.83.43A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.77 1.77C5.73 19 12 19 12 19s6.27 0 7.83-.43a2.5 2.5 0 0 0 1.77-1.77A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3z"/>'),
  bilibili: svg('<path fill="currentColor" d="M7.2 3.3a.9.9 0 0 1 1.27 0L10.9 5.7h2.2l2.43-2.4a.9.9 0 1 1 1.27 1.27L15.66 5.7H18a3 3 0 0 1 3 3v8.1a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8.7a3 3 0 0 1 3-3h2.34L7.2 4.57a.9.9 0 0 1 0-1.27zM6 7.6a1.1 1.1 0 0 0-1.1 1.1v8.1A1.1 1.1 0 0 0 6 17.9h12a1.1 1.1 0 0 0 1.1-1.1V8.7A1.1 1.1 0 0 0 18 7.6zm2.6 3.1a1 1 0 0 1 1 1v1.1a1 1 0 1 1-2 0v-1.1a1 1 0 0 1 1-1zm6.8 0a1 1 0 0 1 1 1v1.1a1 1 0 1 1-2 0v-1.1a1 1 0 0 1 1-1z"/>'),
};

const STYLES = `
:host{display:block;max-width:calc((var(--vp-ratio)) * var(--vp-max-height,80vh));margin-inline:auto;--vp-ratio:16 / 9;--vp-radius:14px}
:host([hidden]){display:none}
*{box-sizing:border-box}
.player{position:relative;overflow:hidden;border-radius:var(--vp-radius);aspect-ratio:var(--vp-ratio);background:#0c0d10;color:#fff;font-family:var(--font-sans-serif,system-ui,sans-serif);outline:1px solid oklch(0 0 0 / .1);outline-offset:-1px}
.media,.poster,.iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:block}
.media,.poster{object-fit:cover}
.poster{transition:transform .35s cubic-bezier(.22,1,.36,1)}
.player:hover .poster{transform:scale(1.02)}
.scrim{position:absolute;inset:0;background:linear-gradient(to bottom,rgb(0 0 0 / .45) 0%,transparent 34%,transparent 65%,rgb(0 0 0 / .52) 100%);pointer-events:none}
.top{position:absolute;inset:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:.75rem;padding:.75rem .9rem;z-index:2}
.title{margin:0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.875rem;font-weight:500;text-shadow:0 1px 4px rgb(0 0 0 / .45)}
.watch{display:inline-flex;align-items:center;gap:.35rem;flex:none;padding:.3rem .65rem;border-radius:999px;background:rgb(20 20 24 / .55);backdrop-filter:blur(10px);color:#fff;font-size:.75rem;text-decoration:none;transition:background-color .14s ease}
.watch:hover{background:rgb(20 20 24 / .8)}
.watch svg{width:14px;height:14px}
.play{position:absolute;inset:50% auto auto 50%;transform:translate(-50%,-50%);z-index:2;display:grid;place-items:center;width:64px;height:64px;padding:0;border:0;border-radius:999px;background:rgb(20 20 24 / .58);backdrop-filter:blur(12px);box-shadow:inset 0 1px 0 rgb(255 255 255 / .36),0 8px 24px rgb(0 0 0 / .35);color:#fff;cursor:pointer;transition:transform .18s cubic-bezier(.22,1,.36,1),background-color .14s ease}
.play svg{width:26px;height:26px;margin-left:2px}
.play:hover{background:rgb(20 20 24 / .78);transform:translate(-50%,-50%) scale(1.06)}
.play:active{transform:translate(-50%,-50%) scale(.96)}
.play:focus-visible,.watch:focus-visible{outline:2px solid #fff;outline-offset:3px}
.dur{position:absolute;right:.8rem;bottom:.7rem;z-index:2;padding:.18rem .48rem;border-radius:6px;background:rgb(0 0 0 / .62);font:500 .75rem/1.3 ui-monospace,monospace;font-variant-numeric:tabular-nums}
@media (prefers-reduced-motion:reduce){.poster,.play{transition:none}}
`;

function sheet() {
  if (_sheet) return _sheet;
  _sheet = new CSSStyleSheet();
  _sheet.replaceSync(STYLES);
  return _sheet;
}

const esc = (v) => String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

export function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const t = Math.floor(sec), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = String(t % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function parseTime(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return 0;
  if (/^\d+(\.\d+)?$/.test(raw)) return Number(raw);
  if (/^\d+(:\d{1,2}){1,2}$/.test(raw)) return raw.split(":").reduce((a, p) => a * 60 + Number(p), 0);
  const m = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
  return m?.[0] ? Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0) : 0;
}

const toUrl = (raw) => { try { return new URL(raw.startsWith("//") ? `https:${raw}` : raw); } catch { return null; } };

export function parseYouTube(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  if (/^[\w-]{6,20}$/.test(raw)) return { id: raw, start: 0 };
  const url = toUrl(raw);
  if (!url || !/(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be)$/i.test(url.hostname)) return null;
  const id = /youtu\.be$/i.test(url.hostname) ? url.pathname.slice(1).split("/")[0] : url.searchParams.get("v") || url.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]+)/)?.[1] || "";
  return /^[\w-]{6,20}$/.test(id) ? { id, start: parseTime(url.searchParams.get("t") || url.searchParams.get("start")) } : null;
}

export function parseBilibili(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  if (/^BV[0-9A-Za-z]{10}$/.test(raw)) return { bvid: raw, page: 1, start: 0 };
  const av = raw.match(/^av(\d+)$/i);
  if (av) return { aid: av[1], page: 1, start: 0 };
  const url = toUrl(raw);
  if (!url || !/(^|\.)bilibili\.com$/i.test(url.hostname)) return null;
  const page = Math.max(1, Number.parseInt(url.searchParams.get("p") || url.searchParams.get("page") || "1", 10) || 1);
  const start = parseTime(url.searchParams.get("t"));
  const bvid = url.searchParams.get("bvid") || url.pathname.match(/\/video\/(BV[0-9A-Za-z]{10})/)?.[1];
  if (bvid && /^BV[0-9A-Za-z]{10}$/.test(bvid)) return { bvid, page, start };
  const aid = url.searchParams.get("aid") || url.pathname.match(/\/video\/av(\d+)/i)?.[1];
  return aid && /^\d+$/.test(aid) ? { aid, page, start } : null;
}

export function resolveEmbed(provider, info, start = 0) {
  const at = Math.floor(start || info.start || 0);
  if (provider === "youtube") {
    const params = new URLSearchParams({ autoplay: "1", playsinline: "1", rel: "0" });
    if (at) params.set("start", String(at));
    return {
      provider,
      embedUrl: `https://www.youtube-nocookie.com/embed/${info.id}?${params}`,
      watchUrl: `https://www.youtube.com/watch?v=${info.id}${at ? `&t=${at}s` : ""}`,
      posters: ["maxresdefault", "sddefault", "hqdefault"].map((n) => `https://i.ytimg.com/vi/${info.id}/${n}.jpg`),
      origins: ["https://www.youtube-nocookie.com", "https://i.ytimg.com"],
    };
  }
  const params = new URLSearchParams({ isOutside: "true", p: String(info.page || 1), autoplay: "1", high_quality: "1", danmaku: "0" });
  if (info.bvid) params.set("bvid", info.bvid); else params.set("aid", info.aid);
  if (at) params.set("t", String(at));
  const watch = new URLSearchParams();
  if ((info.page || 1) > 1) watch.set("p", String(info.page));
  if (at) watch.set("t", String(at));
  const q = watch.toString();
  return {
    provider,
    embedUrl: `https://player.bilibili.com/player.html?${params}`,
    watchUrl: `https://www.bilibili.com/video/${info.bvid || `av${info.aid}`}/${q ? `?${q}` : ""}`,
    posters: [],
    origins: ["https://player.bilibili.com", "https://s1.hdslb.com"],
  };
}

function preconnect(origins) {
  for (const origin of origins) {
    if (preconnected.has(origin)) continue;
    preconnected.add(origin);
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = origin;
    document.head.append(link);
  }
}

class VideoPlayer extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.adoptedStyleSheets = [sheet()];
  }

  connectedCallback() {
    if (this._rendered) return;
    this._rendered = true;
    const ratio = this.getAttribute("ratio");
    if (ratio) this.style.setProperty("--vp-ratio", ratio);
    const title = this.getAttribute("title") || "";
    if (title) this.removeAttribute("title");
    const poster = this.getAttribute("poster") || "";
    const duration = this.getAttribute("duration") || "";
    const start = parseTime(this.getAttribute("start"));
    const src = this.getAttribute("src") || "";

    if (src) {
      const video = document.createElement("video");
      video.className = "media";
      video.src = src;
      video.controls = true;
      video.playsInline = true;
      if (poster) video.poster = poster;
      for (const attr of ["autoplay", "muted", "loop"]) if (this.hasAttribute(attr)) video[attr] = true;
      for (const track of this.querySelectorAll("track")) video.append(track.cloneNode(true));
      const wrap = document.createElement("div");
      wrap.className = "player";
      wrap.append(video);
      this.shadowRoot.append(wrap);
      return;
    }

    const yt = parseYouTube(this.getAttribute("youtube"));
    const bili = !yt && parseBilibili(this.getAttribute("bilibili"));
    if (!yt && !bili) return;
    if (bili && this.hasAttribute("p")) bili.page = Math.max(1, Number.parseInt(this.getAttribute("p"), 10) || 1);
    const embed = resolveEmbed(yt ? "youtube" : "bilibili", yt || bili, start);
    const posters = poster ? [poster, ...embed.posters] : embed.posters;
    const providerName = yt ? "YouTube" : "Bilibili";

    this.shadowRoot.innerHTML = `<div class="player">
      ${posters.length ? `<img class="poster" src="${esc(posters[0])}" alt="${esc(title)}" loading="lazy" decoding="async">` : ""}
      <div class="scrim"></div>
      <div class="top">
        ${title ? `<p class="title">${esc(title)}</p>` : "<span></span>"}
        <a class="watch" href="${esc(embed.watchUrl)}" target="_blank" rel="noopener noreferrer">${ICONS[embed.provider]}<span>${providerName}</span></a>
      </div>
      <button type="button" class="play" aria-label="Play ${esc(title || providerName)}">${ICONS.play}</button>
      ${duration ? `<span class="dur">${esc(duration)}</span>` : ""}
    </div>`;

    const player = this.shadowRoot.querySelector(".player");
    const img = this.shadowRoot.querySelector(".poster");
    let posterIdx = 0;
    img?.addEventListener("error", () => {
      posterIdx += 1;
      if (posterIdx < posters.length) img.src = posters[posterIdx];
      else img.remove();
    });
    img?.addEventListener("load", () => {
      // YouTube returns a 120x90 grey placeholder when maxresdefault does not exist.
      if (embed.provider === "youtube" && img.naturalWidth === 120 && img.naturalHeight === 90 && posterIdx + 1 < posters.length) {
        posterIdx += 1;
        img.src = posters[posterIdx];
      }
    });

    player.addEventListener("pointerenter", () => preconnect(embed.origins), { once: true, passive: true });
    this.shadowRoot.querySelector(".play").addEventListener("click", () => {
      const iframe = document.createElement("iframe");
      iframe.className = "iframe";
      iframe.src = embed.embedUrl;
      iframe.title = title || providerName;
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      player.replaceChildren(iframe);
    });
  }
}

if (!customElements.get("video-player")) customElements.define("video-player", VideoPlayer);
