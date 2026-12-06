/**
 * Generate every consumer's dialect from tokens.json.
 *
 * Consumers speak three languages: Sass, plain CSS, and a JavaScript theme
 * object. Each used to hold its own copy of the palette, which is how two of
 * them ended up naming the same typeface two different ways. Nothing here is
 * hand-maintained — edit tokens.json and rebuild.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const src = JSON.parse(readFileSync(new URL('./tokens.json', import.meta.url), 'utf8'));
mkdirSync(new URL('./dist/', import.meta.url), { recursive: true });

/** Resolve a `{color.primary.orange}` alias against the source tree. */
const deref = (v) =>
	typeof v === 'string' && v.startsWith('{')
		? v.slice(1, -1).split('.').reduce((o, k) => o[k], src).value
		: v;

/** Every leaf under the colour/shape/font groups, flattened to `name -> value`. */
function collect() {
	const out = [];
	for (const group of Object.values(src.color)) {
		for (const [name, t] of Object.entries(group)) out.push([name, deref(t.value), t.use]);
	}
	for (const [name, t] of Object.entries(src.semantic)) out.push([name, deref(t.value), t.use]);
	for (const [name, t] of Object.entries(src.font)) out.push([name, deref(t.value), t.use]);
	for (const [name, t] of Object.entries(src.shape)) out.push([name, deref(t.value), t.use]);
	return out;
}

const tokens = collect();

/* Translucent variants, derived from the base colour. Named --cs-<name>-a<NN>,
 * e.g. --cs-oxblood-a18. Generated rather than hand-written so changing the
 * base colour carries through every transparency that uses it. */
const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const alphaTokens = [];
for (const [name, alphas] of Object.entries(src.alpha || {})) {
	if (name.startsWith('_')) continue;
	const base = tokens.find(([n]) => n === name);
	if (!base) throw new Error(`alpha: no such token "${name}"`);
	const [r, g, b] = hexToRgb(base[1]);
	for (const a of alphas) {
		alphaTokens.push([`${name}-a${String(a).replace('0.', '').padEnd(2, '0')}`, `rgba(${r}, ${g}, ${b}, ${a})`]);
	}
}
tokens.push(...alphaTokens);
const dark = Object.entries(src.semanticDark).map(([n, t]) => [n, deref(t.value)]);
const banner = (lang) =>
	`${lang === 'css' ? '/*' : '/*'} Generated from tokens.json by build.mjs — do not edit.\n` +
	`   ${src.meta.source} */\n`;

/* ── CSS custom properties — any plain-CSS consumer ── */
const cssBody =
	`:root {\n` +
	tokens.map(([n, v, use]) => `\t--cs-${n}: ${v};${use ? ` /* ${use} */` : ''}`).join('\n') +
	`\n}\n\n` +
	`/* Dark scheme — for consumers that have one. */\n` +
	`[data-theme='dark'], .dark {\n` +
	dark.map(([n, v]) => `\t--cs-${n}: ${v};`).join('\n') +
	`\n}\n`;
writeFileSync(new URL('./dist/tokens.css', import.meta.url), banner('css') + cssBody);

/* ── Sass — the same custom properties, plus $cs-* for compile-time use. ── */
const scssBody =
	tokens
		.filter(([, v]) => !String(v).includes(',') || String(v).startsWith('rgba'))
		.map(([n, v]) => `$cs-${n}: ${v};`)
		.join('\n') +
	`\n\n` +
	cssBody;
writeFileSync(new URL('./dist/tokens.scss', import.meta.url), banner('scss') + scssBody);

/* ── TypeScript — for theme objects that are JavaScript, not CSS. ── */
const camel = (s) => s.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const tsBody =
	`export const tokens = {\n` +
	tokens.map(([n, v]) => `\t${camel(n)}: ${JSON.stringify(v)},`).join('\n') +
	`\n} as const;\n\n` +
	`export const tokensDark = {\n` +
	dark.map(([n, v]) => `\t${camel(n)}: ${JSON.stringify(v)},`).join('\n') +
	`\n} as const;\n\n` +
	`export type TokenName = keyof typeof tokens;\n\n` +
	`/** The same values as CSS custom property names, for \`var()\` call sites. */\n` +
	`export const cssVar = (name: TokenName): string =>\n` +
	`\t\`var(--cs-\${String(name).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())})\`;\n`;
writeFileSync(new URL('./dist/tokens.ts', import.meta.url), banner('ts') + tsBody);

/* Also emit plain ESM + types. Bundlers do not transpile TypeScript found in
 * node_modules without being told to, so shipping only .ts makes every consumer
 * add `transpilePackages`. Shipping .js + .d.ts means the package just works. */
const jsBody = tsBody
	.replace(/ as const;/g, ';')
	.replace(/export type TokenName[^\n]*\n\n/, '')
	.replace(/export const cssVar = \(name: TokenName\): string =>/, 'export const cssVar = (name) =>');
writeFileSync(new URL('./dist/tokens.js', import.meta.url), banner('js') + jsBody);

const dtsBody =
	`export declare const tokens: {\n` +
	tokens.map(([n]) => `\treadonly ${camel(n)}: string;`).join('\n') +
	`\n};\n\nexport declare const tokensDark: {\n` +
	dark.map(([n]) => `\treadonly ${camel(n)}: string;`).join('\n') +
	`\n};\n\nexport type TokenName = keyof typeof tokens;\n` +
	`export declare function cssVar(name: TokenName): string;\n`;
writeFileSync(new URL('./dist/tokens.d.ts', import.meta.url), banner('dts') + dtsBody);

console.log(`  ${tokens.length} tokens + ${dark.length} dark overrides → dist/tokens.{css,scss,ts,js,d.ts}`);
