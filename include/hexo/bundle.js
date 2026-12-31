/**
 * 主题脚本的 npm 依赖：source/js 下的 ES 模块可直接 import npm 包（如 lucide 图标），
 * 生成时由 esbuild 把用到的导出内联进脚本——按引用摇树，只打进实际 import 的图标。
 * 浏览器解析不了裸模块名，这类脚本须以 <script type="module"> 加载并经过这一步；
 * 入口里相对路径的 import 保持原样，兄弟模块仍由浏览器按模块加载、共享同一份实例
 * @module hexo/bundle
 */
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const esbuild = require("esbuild");

// 行首的静态 import，来源是裸模块名（不以 . 或 / 开头，也不带协议）
const PACKAGE_IMPORT_RE = /^import\s[^"';]*["'](?![./]|\w+:)/m;
const CACHE_PATH = path.join(os.tmpdir(), "gnix-build-cache", "bundle-cache.json");

let diskCache = null;
let cacheDirty = false;

function loadBundleCache() {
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
    // Ignore corrupt cache.
  }
  diskCache = { v: 1, entries: {} };
  return diskCache;
}

function saveBundleCache() {
  if (!cacheDirty || !diskCache) return;
  try {
    fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true });
    fs.writeFileSync(CACHE_PATH, JSON.stringify(diskCache));
    cacheDirty = false;
  } catch {
    // Best-effort cache write.
  }
}

const keepLocalImports = {
  name: "gnix-keep-local-imports",
  setup(build) {
    build.onResolve({ filter: /^\.{0,2}\// }, (args) => (args.importer === "<stdin>" ? { path: args.path, external: true } : undefined));
  },
};

module.exports = (hexo) => {
  const sourceDir = path.join(hexo.theme_dir, "source") + path.sep;
  let depsVersion = "";
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(hexo.theme_dir, "package.json"), "utf8"));
    depsVersion = JSON.stringify(pkg.dependencies || {});
  } catch {}

  hexo.extend.filter.register("after_render:js", (code, data) => {
    if (!data?.path?.startsWith(sourceDir) || !PACKAGE_IMPORT_RE.test(code)) return code;
    const cache = loadBundleCache();
    const key = crypto.createHash("sha256").update(`${data.path}\0${depsVersion}\0${code}`).digest("base64url");
    if (typeof cache.entries[key] === "string") return cache.entries[key];

    return esbuild
      .build({
        stdin: { contents: code, resolveDir: path.dirname(data.path), sourcefile: path.relative(hexo.theme_dir, data.path) },
        bundle: true,
        format: "esm",
        charset: "utf8",
        write: false,
        logLevel: "silent",
        plugins: [keepLocalImports],
      })
      .then((result) => {
        const bundled = result.outputFiles[0].text;
        cache.entries[key] = bundled;
        cacheDirty = true;
        return bundled;
      });
  });

  hexo.extend.filter.register("after_generate", saveBundleCache);
  hexo.extend.filter.register("before_exit", saveBundleCache);
};
