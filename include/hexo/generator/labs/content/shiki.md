## Inline Code

Prefix inline code with `{language}` to highlight it.

- `{python} print("Hello")`
- `{javascript} console.log("Hello")`

## Code Blocks

A filename can follow the language. Use the copy and wrap buttons; blocks longer than 15 lines collapse by default.

```python fibonacci.py
def fibonacci(n):
    a, b = 0, 1
    for _ in range(n):
        yield a
        a, b = b, a + b

print(list(fibonacci(8)))
```

## Line Markers

Place comment markers at the end of a line.

```ts
console.log("before"); // [!code --]
console.log("after"); // [!code ++]
console.log("selected"); // [!code highlight]
console.warn("Check input"); // [!code warning]
console.error("Missing input"); // [!code error]
```

## Focus

```ts
const width = 1440;
const height = 900; // [!code focus]
console.log(width, height);
```

## Fence Options

Add `line-numbers` and highlighted line ranges after the language and filename. Line numbers start at 1 and are excluded from copied code. Indent guides are on by default; `{indent:false}` disables them.

```ts dimensions.ts line-numbers {2}
const width = 1440;
const height = 900;
console.log(width, height);
```

## Fold

Use `fold:start` and `fold:end` to mark a region. Click its label to expand or collapse it.

```ts
// [!code fold:start] Dimensions
const width = 1440;
const height = 900;
// [!code fold:end]
console.log(width, height);
```

## Colors and Icons

```css
:root {
  --accent: #89b4fa;
  --surface: rgb(30 30 46);
}
```

`lucide:` and `i-lucide-` names preview the theme's existing local icons.

```ts
const icons = ["lucide:search", "i-lucide-heart"];
```
