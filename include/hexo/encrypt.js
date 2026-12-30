/**
 * 加密文章：front-matter 写 `encrypt: true` 即由本模块在构建期用 AES-256-GCM 加密正文，
 * 密码取主题配置的 encrypt.password（`password: xxx` 是旧写法，继续认作加密标记）。
 * 加密载荷为 salt | iv | ciphertext | tag 的 base64，客户端解密见 source/js/crypto.js
 * @module hexo/encrypt
 */
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { enhanceGalleryLinks } = require("../util/gallery");

const ITERATIONS = 100_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const CACHE_PATH = path.join(os.tmpdir(), "gnix-build-cache", "encrypt-cache.json");

let diskCache = null;
let cacheDirty = false;

function loadEncryptCache() {
  if (diskCache) return diskCache;
  try {
    if (fs.existsSync(CACHE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CACHE_PATH, "utf8"));
      if (parsed && parsed.v === 1 && parsed.entries && typeof parsed.entries === "object") {
        diskCache = parsed;
        return diskCache;
      }
    }
  } catch {
    // Ignore corrupt cache and rebuild cleanly.
  }
  diskCache = { v: 1, entries: {} };
  return diskCache;
}

function saveEncryptCache() {
  if (!cacheDirty || !diskCache) return;
  try {
    fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true });
    fs.writeFileSync(CACHE_PATH, JSON.stringify(diskCache));
    cacheDirty = false;
  } catch {
    // Best-effort cache write.
  }
}

// 已加密正文的哨兵：同一进程里二次渲染（hexo s 热更新、重复 generate）时据此跳过，
// 否则会把占位表单再加密一层
const ENCRYPTED_MARKER = 'id="encrypted-article"';

function escapeAttribute(value) {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** 文章是否加密。加密文章不进任何公开列表（归档、首页、搜索索引、站点地图、feed、.md 直出） */
function isEncrypted(post) {
  if (!post) return false;
  return post.encrypt === true || Boolean(post.password || post.password === 0);
}

function getPassword(hexo) {
  const configured = hexo.theme.config.encrypt?.password;
  if (configured === undefined || configured === null || configured === "") return null;
  return String(configured);
}

/** 与 source/js/crypto.js 一一对应的加密：密钥由 PBKDF2-SHA256 迭代 100000 次派生 */
function encryptPayload(plaintext, passphrase) {
  const salt = crypto.randomBytes(SALT_BYTES);
  const iv = crypto.randomBytes(IV_BYTES);
  const key = crypto.pbkdf2Sync(passphrase, salt, ITERATIONS, 32, "sha256");
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return Buffer.concat([salt, iv, body, cipher.getAuthTag()]).toString("base64");
}

/** 按 (passphrase, plaintext) 的 SHA-256 复用密文（不落明文与密码），避免 270+ 标签页重复跑 PBKDF2 */
function encryptPayloadCached(plaintext, passphrase) {
  const cache = loadEncryptCache();
  const key = crypto.createHash("sha256").update(`${ITERATIONS}\0${passphrase}\0${plaintext}`).digest("base64url");
  if (typeof cache.entries[key] === "string") return cache.entries[key];
  const ciphertext = encryptPayload(plaintext, passphrase);
  cache.entries[key] = ciphertext;
  cacheDirty = true;
  return ciphertext;
}

module.exports = (hexo) => {
  // 「秘密花园」的文章清单在构建期整体加密后随页面下发：解锁前页面源码里只有密文，
  // 标题与链接都不外泄；解不开就是密码不对，不必再存一份校验值
  hexo.extend.helper.register("encrypt_payload", (plaintext) => {
    const password = getPassword(hexo);
    if (!password || typeof plaintext !== "string" || !plaintext) return null;
    return encryptPayloadCached(plaintext, password);
  });

  hexo.extend.filter.register("after_generate", saveEncryptCache);
  hexo.extend.filter.register("before_exit", saveEncryptCache);

  hexo.extend.filter.register(
    "after_post_render",
    (data) => {
      if (!isEncrypted(data)) return data;
      if (typeof data.content === "string" && data.content.includes(ENCRYPTED_MARKER)) return data;

      const __ = hexo.theme.i18n.__(data.lang || data.language || hexo.config.language);
      const password = getPassword(hexo);

      if (!password) {
        // 标了加密却没配密码：失败要往「关」的方向倒——正文只留一句提示，绝不原样输出
        hexo.log.error("[gnix] %s 标记了加密，但主题配置缺少 encrypt.password，正文已置为占位内容", data.source);
        data.content = `<div class="encrypted-content"><p class="gate__message text-base">${__("encrypt.unconfigured")}</p></div>`;
        // 摘要不覆盖：加密文章也带着自己 front-matter 里写的 excerpt
        data.more = "";
        data.encrypt = true;
        return data;
      }

      const context = { config: hexo.config, page: data };
      const gallery = hexo.locals?.get("data")?.gallery;
      const content = enhanceGalleryLinks(data.content, gallery, {
        language_locale: () => hexo.extend.helper.get("language_locale").call(context, data),
        localized_url_for: (target) => hexo.extend.helper.get("localized_url_for").call(context, target),
      });
      const base64 = encryptPayloadCached(content, password);

      // 门禁表单与归档页「秘密花园」共用 default.css 的 .gate 语汇：无边框、mono 标记 + 强调色
      data.content = `
<div class="encrypted-content" id="encrypted-article" data-error-message="${escapeAttribute(__("encrypt.error"))}">
  <div class="encrypted-data" style="display:none">${base64}</div>
  <form class="gate" id="encrypt-form" autocomplete="off">
    <p class="gate__message text-base">${__("encrypt.message")}</p>
    <div class="gate__field">
      <span class="gate__mark text-xs" aria-hidden="true">✳</span>
      <input class="gate__input text-base" type="password" id="encrypt-pass" name="password" placeholder="${escapeAttribute(__("encrypt.placeholder"))}" aria-label="${escapeAttribute(__("encrypt.placeholder"))}" enterkeyhint="done" autocomplete="current-password" required />
      <button class="gate__submit text-xs" type="submit">${__("encrypt.unlock")}</button>
    </div>
  </form>
</div>`;

      data.more = "";
      data.encrypt = true;

      return data;
    },
    1000,
  );
};

// 供构建侧脚本与自检使用（加密格式须与 source/js/crypto.js 严格对应）
module.exports.isEncrypted = isEncrypted;
module.exports.encryptPayload = encryptPayload;
