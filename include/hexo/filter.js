const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

const POST_RESERVED_KEYS = [
  "title", "date", "updated", "comments", "layout", "_content", "source", "slug",
  "photos", "link", "raw", "published", "content", "excerpt", "more", "path",
  "permalink", "full_source", "asset_dir", "tags", "categories", "prev", "next",
  "__post", "i18n_lang", "i18n_path", "i18n_key", "lang", "language", "markdown_path",
];

const PAGE_RESERVED_KEYS = [
  "title", "date", "updated", "comments", "layout", "_content", "source", "path",
  "raw", "content", "excerpt", "more", "permalink", "full_source", "__page",
  "i18n_lang", "i18n_path", "i18n_key", "lang", "language",
];

module.exports = (hexo) => {
  const RESERVED_KEYS = {
    post: POST_RESERVED_KEYS,
    page: PAGE_RESERVED_KEYS,
  };

  function loadLayoutConfig(layout) {
    let config = {};
    const configInSiteDir = path.join(hexo.base_dir, `_config.${layout}.yml`);
    const configInThemeDir = path.join(hexo.theme_dir, `_config.${layout}.yml`);
    [configInSiteDir, configInThemeDir].forEach((configPath) => {
      if (fs.existsSync(configPath)) {
        config = Object.assign(config, yaml.load(fs.readFileSync(configPath)));
      }
    });
    return config;
  }

  const ALTERNATIVE_CONFIG = {
    post: loadLayoutConfig("post"),
    page: loadLayoutConfig("page"),
  };

  function stripConfig(source, reservedKeys) {
    const localOnlyKeys = ["i18n"];
    const result = {};
    Object.keys(source)
      .filter((key) => !key.startsWith("_") && !reservedKeys.includes(key) && !localOnlyKeys.includes(key) && typeof source[key] !== "function")
      .forEach((key) => {
        result[key] = source[key];
      });
    return result;
  }

  hexo.extend.filter.register("template_locals", (locals) => {
    // inject helper functions
    locals.helper = {};
    const helpers = hexo.extend.helper.list();
    for (const name in helpers) {
      locals.helper[name] = helpers[name].bind(locals);
    }
    if (typeof locals.__ === "function") {
      locals.helper.__ = locals.__;
    }
    if (typeof locals._p === "function") {
      locals.helper._p = locals._p;
    }

    const page = locals.page;
    if (page) {
      locals.config = Object.assign({}, locals.config, locals.theme);
      if (page.layout in ALTERNATIVE_CONFIG) {
        // load alternative config if exists
        locals.config = Object.assign(locals.config, ALTERNATIVE_CONFIG[page.layout]);
      }
      // merge page configs
      if (page.__post === true) {
        Object.assign(locals.config, stripConfig(page, RESERVED_KEYS.post));
      } else if (page.__page === true) {
        Object.assign(locals.config, stripConfig(page, RESERVED_KEYS.page));
      }
    }

    return locals;
  });
};
