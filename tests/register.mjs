/* Lets `node --test` run the TypeScript under src/ directly, with no build
   step and no extra dependency: Node strips the types itself (22.18+), and
   this hook resolves what the bundler normally would — the `@/` alias,
   extensionless relative imports, and JSON modules such as
   `@clayspace/tokens/json`. Used by `npm test` only. */
import { register } from "node:module";

register("./resolve-hook.mjs", import.meta.url);
