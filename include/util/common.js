/**
 * 共享的工具函数和常量
 */
const { Component, Fragment } = require("inferno");
const view = require("../hexo/view");
const { createElement } = require("inferno-create-element");

const cache = new Map();
const componentCache = new Map();

// 列表日期的英文缩写月（Oct）：与扉页日期一样固定英文，不随站点语言切换
const shortMonthFormatter = new Intl.DateTimeFormat("en", { month: "short" });

function cacheComponent(type, prefix, transform) {
  return (props) => {
    const targetProps = transform(props);
    if (targetProps === null || typeof targetProps !== "object") {
      return null;
    }
    const cacheId = `${prefix}:${JSON.stringify(targetProps)}`;
    let element = cache.get(cacheId);
    if (!element) {
      element = createElement(type, targetProps);
      cache.set(cacheId, element);
    }
    return element;
  };
}

module.exports = {
  // 导出常用的依赖
  Component,
  Fragment,
  view,
  cacheComponent,

  // dev 热更新用：缓存元素引用着旧组件类，清 require 缓存时须一并清空
  clearComponentCache: () => {
    cache.clear();
    componentCache.clear();
  },

  // 通用的组件加载函数（缓存模块解析，避免每页重复 require.resolve）
  loadComponent: (componentPath, fallback = null) => {
    if (componentCache.has(componentPath)) {
      const cached = componentCache.get(componentPath);
      return cached === undefined ? fallback : cached;
    }
    try {
      const Widget = view.require(componentPath);
      const resolved = Widget.Cacheable ? Widget.Cacheable : Widget;
      componentCache.set(componentPath, resolved);
      return resolved;
    } catch (_) {
      componentCache.set(componentPath, undefined);
      return fallback;
    }
  },

  handleWidgetError: (name) => {
    console.warn(`[gnix-theme] Failed to load widget: ${name}`);
  },

  // 字数：去掉标签后，一个 CJK 字符或一个拉丁单词计一；文章信息弹层与扉页题注共用
  getWordCount: (content) => {
    if (typeof content !== "string") return 0;
    const text = content.replace(/<\/?[a-z][^>]*>/gi, "").trim();
    return text ? (text.match(/[\u00ff-\uffff]|[a-zA-Z]+/g) || []).length : 0;
  },

  isValidDate: (val) => val instanceof Date && !Number.isNaN(val.getTime()),
  parseISO: (str) => new Date(str),
  // 列表日期统一为「缩写月 + 日」，日补零到两位（Oct 04）：
  // 日期是一列数字，等宽等长才对得齐
  formatMonthDay: (d) => `${shortMonthFormatter.format(d)} ${String(d.getDate()).padStart(2, "0")}`,
  dateFormatters: {
    longMonth: new Intl.DateTimeFormat("en", { month: "long" }),
  },
};
