const { assertUiLint } = require("../tools/ui-lint.cjs");

// Also enforce the rule for direct Hexo commands and development rebuilds.
hexo.extend.filter.register("before_generate", () => {
  assertUiLint();
}, 0);
