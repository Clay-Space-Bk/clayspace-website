# Catalogs for Studio ONE (generated — do not edit)

What the website can take from a published snapshot (contract v1.3), as JSON
for Studio ONE to copy into its editor. Both files are **generated** from the
website's code; edit the code, then regenerate:

```bash
npm run -s content:sections > documents/admin-control/catalogs/section-catalog.json
npm run -s content:slots    > documents/admin-control/catalogs/slot-catalog.json
```

CI regenerates both and fails if the committed files differ ("Catalogs are
current" in `.github/workflows/ci.yml`).

| File | Source | Shape |
|---|---|---|
| `section-catalog.json` | `SECTION_PAGES` in `src/lib/content/sections.ts` | `[{ path, key, label, locked, anchor?, note? }]` — the `pages[].sections` keys per page. `locked` sections can't be hidden or moved. `anchor` is the element id a `#fragment` link targets; hiding the section drops nav links to it |
| `slot-catalog.json` | `COPY_SLOTS`, `SEO_PAGES`, `SEO_LIMITS` in `src/lib/content/slots.ts` | `{ catalogVersion, contract, copy: [{ path, key, label, maxLength, fallback, multiline?, section? }], seo: { limits, pages } }`. `section` is the section key (above) the slot sits in, where the page has a section catalog — a hidden section hides its slots too. v1.3 adds `footer: { maxGroups, labelMaxLength, note, builtin }` (the built-in footer in contract shape, to import) and `images: { maxVariants, suggestedWidths, sizes, note }` from `FOOTER_CATALOG` / `IMAGE_CATALOG` |
