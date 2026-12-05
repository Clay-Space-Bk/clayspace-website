# @clayspace/tokens

Design tokens for Clay Space Ceramic Center — one source of truth, generated
into each consumer's dialect.

`tokens.json` is the only file anyone edits. `npm run build` regenerates:

| Output | For |
|---|---|
| `dist/tokens.css` | plain-CSS consumers — `:root { --cs-* }` plus a dark scheme |
| `dist/tokens.scss` | Sass consumers — the same custom properties, plus `$cs-*` for compile-time use |
| `dist/tokens.ts` | JavaScript theme objects, with a `cssVar()` helper for `var()` call sites |

## Use it

```bash
npm install github:Clay-Space-Bk/clayspace-tokens#v0.1.0
```

**Sass.** Sass resolves bare specifiers against its load paths and does not read
a package's `exports` map, so add `node_modules` to `sassOptions.loadPaths`,
then:

```scss
@use '@clayspace/tokens/dist/tokens.scss';
```

`@use` must come before any other rule in the file.

**CSS.**

```css
@import '@clayspace/tokens/dist/tokens.css';
```

**TypeScript.**

```ts
import { tokens, tokensDark, cssVar } from '@clayspace/tokens';

tokens.orange;      // "#EE552B"
cssVar('orange');   // "var(--cs-orange)"
```

## Change a token

Edit `tokens.json`, run `npm run build`, commit both. `npm run check` fails if
`dist/` is out of step with the source — wire it into CI and the two can't
drift.

## Why this exists

The palette used to live in three places: a Sass file in the marketing site, a
CSS file in the admin app, and a JavaScript theme object beside it. Same values,
three languages, nothing keeping them in step. They had already drifted — the
same typeface was registered under two different family names, so one consumer
was silently falling back to Helvetica.

Values come from **Brand Exploration R3** (direction locked). The deck carries
no hex list; these were sampled from its artwork.

The primary orange is `#EE552B`. It is not `#F95C20`, whatever older files say.
