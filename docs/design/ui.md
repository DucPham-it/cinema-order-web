
## Style

Classic movie theater: tall, big, bold headlines like marquee signage; a warm cream background, navy text, and red and gold accents.

## Fonts

| Role | Font | Weight | Used for |
|---|---|---|---|
| Display | Big Shoulders Display | 900 | H1, H2, logo, movie titles, signage |
| Body | Manrope | 400, 600, 700, 800 | Paragraphs, buttons, forms, showtimes, ticket prices |

Both support Vietnamese and are licensed under SIL OFL 1.1.

### Type sizes

| Element | Size | Line height |
|---|---|---|
| Hero H1 | `clamp(60px, 11vw, 148px)` | 1.22 |
| Body | 16px | 1.6 |

- H1 and H2 are uppercase, with `.01em` letter spacing.
- On screens up to 560px wide, the hero H1 is 60px.
- Don't use Big Shoulders Display for long paragraphs.

## Colors

| Token | Hex | Role |
|---|---|---|
| `--navy` | `#212156` | Headings, dark buttons |
| `--red` | `#a52c20` | Primary buttons, accents |
| `--gold` | `#efb63f` | Highlighted secondary buttons |
| `--cream` | `#f9efe5` | Page background |
| `--white` | `#fffaf5` | Warm white |
| `--ink` | `#24213d` | Body text |
| `--muted` | `#716b75` | Secondary text |
| `--line` | `#ded1c5` | Borders |
| `--blue` | `#123654` | Supporting dark blue |
| `--green` | `#267655` | Supporting green |

### Usage

- `--cream` background, `--ink` text, `--navy` headings.
- Primary button: `--red` background, white text.
- Gold button: `--gold` background, `--navy` text.
- Don't use `--gold` for text on cream; it's hard to read.

## Sample CSS

```css
:root {
  --navy: #212156;
  --red: #a52c20;
  --gold: #efb63f;
  --cream: #f9efe5;
  --white: #fffaf5;
  --ink: #24213d;
  --muted: #716b75;
  --line: #ded1c5;
  --blue: #123654;
  --green: #267655;
  --font-display: "Big Shoulders Display", sans-serif;
  --font-body: "Manrope", sans-serif;
}

body {
  background: var(--cream);
  color: var(--ink);
  font: 400 16px/1.6 var(--font-body);
}

h1, h2 {
  font-family: var(--font-display);
  font-weight: 900;
  line-height: 1.22;
  letter-spacing: .01em;
  text-transform: uppercase;
  color: var(--navy);
}
```
