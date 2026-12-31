Currently using Shiki **4.8.3**. See the [transformer documentation](https://shiki.style/packages/transformers) for the full syntax.

## Inline Code

Prefix inline code with `{language}` to enable syntax highlighting.

- **Plain**: `printf("Hello, World")`
- **Python**: `{python} print("Hello, World")`
- **JavaScript**: `{javascript} console.log("Hello, World")`
- **HTML**: `{html} <h1>Hello, World!</h1>`
- **Rust**: `{rust} fn main() { println!("Hello, World!"); }`
- **Shell**: `{shell} echo "Hello, World!"`

## Code Blocks

A filename can follow the language. Blocks keep the copy button and wrap toggle, and collapse by default when longer than 15 lines.

```python fibonacci.py
def fibonacci(n):
    fib_sequence = [0, 1]
    while len(fib_sequence) < n:
        fib_sequence.append(fib_sequence[-1] + fib_sequence[-2])
    return fib_sequence


# Example usage
print(fibonacci(10)) # Output: [0, 1, 1, 2, 3, 5, 8, 13, 21, 34]
```

### Layout Edge Cases

#### Long Code

```md
## One Line

So, so you think you can tell Heaven from Hell blue skies from pain Can you tell a green field from a cold steel rail? A smile from a veil? Do you think you can tell? And did they get you to trade your heroes for ghosts? Hot ashes for trees? Hot air for a cool breeze? Cold comfort for change? And did you exchange a walk on part in the war for a lead role in a cage? How I wish, how I wish you were here We're just two lost souls swimming in a fish bowl year after year Running over the same old ground What have you found? The same old fears Wish you were here

---

## Multiple Lines

So, so you think you can tell
Heaven from Hell
blue skies from pain
Can you tell a green field
from a cold steel rail?
A smile from a veil?
Do you think you can tell?

And did they get you to trade
your heroes for ghosts?
Hot ashes for trees?
Hot air for a cool breeze?
Cold comfort for change?
And did you exchange
a walk on part in the war
for a lead role in a cage?

How I wish, how I wish you were here
We're just two lost souls swimming in a fish bowl
year after year
Running over the same old ground
What have you found?
The same old fears
Wish you were here
```

#### Lists

- This is a list item
  - This is a nested sub-item, followed by a code block

    ```python
    def hello_world():
        print("hello")
    ```

## Transformers

Place comment markers at the end of a line; standalone markers apply from the following line. Meta follows the language and filename in the fence. Line numbers start at 1 and include blank lines.

### Diff

```ts
console.log("hewwo"); // [!code --]
console.log("hello"); // [!code ++]
console.log("goodbye");
```

### Highlight

```ts
console.log("Not highlighted");
console.log("Highlighted"); // [!code highlight]
console.log("Not highlighted");
```

### Range

Use `:n` for a line count, or `:start` / `:end` to mark a region.

```ts
// [!code highlight:start]
const width = 1440;
const height = 900;
// [!code highlight:end]
console.log(width, height);
```

### Meta Highlight

Write `ts sample.ts {1,3-4}` in the fence without changing the source. `highlight={1,3-4}` and `hl={1,3-4}` also work.

```ts sample.ts {1,3-4}
console.log("Highlighted");
console.log("Not highlighted");
console.log("Highlighted");
console.log("Highlighted");
```

### Word Highlight

```ts
// [!code word:Hello]
const message = "Hello World";
console.log(message); // prints Hello World
```

### Meta Word Highlight

Write `ts /Hello/` in the fence to highlight matching text.

```ts /Hello/
const message = "Hello World";
console.log(message); // prints Hello World
```

### Focus

```ts
console.log("Not focused");
console.log("Focused"); // [!code focus]
console.log("Not focused");
```

### Error Level

```ts
console.log("No errors or warnings");
console.error("Error"); // [!code error]
console.warn("Warning"); // [!code warning]
console.log("Info"); // [!code info]
```

### Meta Presets

Diff, focus, and error levels can also be written directly in the fence.

```ts remove={1} add={2}
console.log("hewwo");
console.log("hello");
console.log("goodbye");
```

```ts focus={2}
console.log("Not focused");
console.log("Focused");
console.log("Not focused");
```

```ts error={2} warning={3} info={4}
console.log("No errors or warnings");
console.error("Error");
console.warn("Warning");
console.log("Info");
```

### Indent Guides

Guides are on by default. Set their width with `{indent:4}`, or disable them with `{indent:false}`.

```ts {indent:2}
function inspect(values: number[][]) {
  return values.map((row) => {
    const doubled = row.map((value) => value * 2);

    return doubled;
  });
}
```

### Fold

Click the region label to expand or collapse it. Both `fold:start` / `fold:end` and `fold:n` are supported.

```ts
// [!code fold:start] Options
const width = 1440;
const height = 900;
// [!code fold:end]
console.log(width, height);
```

### Color Highlight

Color values display their matching background color.

```css
:root {
  --accent: #89b4fa;
  --surface: rgb(30 30 46);
  --highlight: oklch(0.8 0.12 80);
  color: rebeccapurple;
}
```

### Inlay Iconify

Preview `lucide:` and `i-lucide-` icon names using the theme's existing local icons.

```ts
const icons = ["lucide:search", "lucide:arrow-right", "i-lucide-heart"];
```

### Line Numbers

Add `line-numbers` to the fence. Copied code excludes the numbers.

```ts sample.ts line-numbers {2}
const width = 1440;
const height = 900;
console.log(width, height);
```

### Remove Comments

Add `remove-comments` to remove ordinary comments in this block only.

```ts remove-comments
// Example comment
const count = 2; // Inline comment
console.log(count);
```

### Colorized Brackets

```ts
function inspect(values: number[][]) {
	return values.map((row) => {
		return row.map((value) => ({ value, positive: value > 0 }));
	});
}
console.log(inspect([[1, 2], [3, 4]]));
```

### Literal Markers

Escape the exclamation mark to display a marker without triggering it.

```ts
console.log("Literal marker"); // [\!code highlight]
```
