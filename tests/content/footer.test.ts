// Footer / secondary nav from the snapshot (contract v1.3 `footer`). Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { BUILTIN_FOOTER, resolveFooter } from "@/lib/content/footer";
import { builtinFooter } from "@/lib/content/builtin/footer";
import { fallbackSnapshot } from "@/lib/content/fallback";
import { EMPTY_MEANS_BUILTIN, fillEmptyCollections } from "@/lib/content/load";
import { hiddenAnchors } from "@/lib/content/sections";
import { FOOTER_CATALOG, slotCatalog } from "@/lib/content/slots";
import { validateSnapshot } from "@/lib/content/validate";
import type { ContentSnapshot } from "@/lib/content/types";

const fixture = (name: string) => JSON.parse(readFileSync(join(process.cwd(), "tests/fixtures/content", name), "utf8")) as ContentSnapshot;
const v13 = fixture("valid-v13.json");
const v12 = fixture("valid-v12-combined.json");

test("built-in footer is the hand-written one, link for link", () => {
    // The pre-v1.3 ShopModernFooter, in order. Its markup is rendered from this now.
    assert.deepEqual(BUILTIN_FOOTER, [
        { label: "STUDIO", links: [["Home", "/"], ["About", "/about"], ["Membership", "/membership"], ["Journal", "/journal"], ["Contact", "/contact"]] },
        { label: "LEARN", links: [["Classes", "/classes"], ["Workshops", "/workshops"], ["Classes for Kids", "/camps"], ["Clay Camp", "/clay-camp"], ["Events", "/events"]] },
        { label: "SHOP", links: [["Ceramics", "/ceramics"], ["Café", "/cafe"], ["Gift Cards", "/gift-cards"], ["Tools & Clay", "/shop"]] },
        { label: "HELP", links: [["FAQ", "/faq"], ["Rules & Policies", "/rules-policies"], ["Careers", "/careers"], ["Outside Firing", "/firing-inquiry"],
            ["Commissions", "/commissions"], ["Centered in Equity", "/centered-in-equity"], ["Member Portal", "/member-portal"]] },
    ].map((g) => ({ label: g.label, links: g.links.map(([label, href]) => ({ label, href })) })));
});

test("no published footer → the built-in object itself (layout adds no provider)", () => {
    assert.equal(resolveFooter(undefined), BUILTIN_FOOTER);
    assert.equal(resolveFooter([]), BUILTIN_FOOTER);
    assert.equal(resolveFooter(undefined, new Set()), BUILTIN_FOOTER);
    assert.equal(resolveFooter(builtinFooter).length, BUILTIN_FOOTER.length);
    assert.deepEqual(resolveFooter(builtinFooter), BUILTIN_FOOTER);
});

test("v1.3 fixture: order, #fragment, external https, childless group, hidden section", () => {
    const out = resolveFooter(v13.footer, hiddenAnchors(v13));
    assert.deepEqual(out, [
        { label: "LEARN", links: [
            { label: "Semester Classes", href: "/classes/" },
            { label: "Book on Sawyer", href: "https://www.hisawyer.com/clay-space", external: true },
        ] },
        // /about#equity is dropped: the fixture hides /about's equity section
        { label: "VISIT", links: [{ label: "Our Team", href: "/about#team" }, { label: "Find Us", href: "/contact" }] },
        { label: "Work With Us", links: [{ label: "Work With Us", href: "/careers" }] },
    ]);
    // Without the hidden section the link stays.
    assert.equal(resolveFooter(v13.footer)[1].links.length, 3);
});

test("a published footer whose every link is hidden falls back to the built-in one", () => {
    const only = [{ id: "g", label: "G", href: "/about", order: 1, children: [{ id: "e", label: "Equity", href: "/about#equity", order: 1 }] }];
    assert.equal(resolveFooter(only, new Set(["/about#equity"])), BUILTIN_FOOTER);
});

test("grandchildren are ignored; ties keep snapshot order", () => {
    const out = resolveFooter([
        { id: "a", label: "A", href: "/", order: 1, children: [
            { id: "x", label: "X", href: "/x", order: 5, children: [{ id: "deep", label: "Deep", href: "/deep", order: 1 }] },
            { id: "y", label: "Y", href: "/y", order: 5 },
        ] },
    ]);
    assert.deepEqual(out, [{ label: "A", links: [{ label: "X", href: "/x" }, { label: "Y", href: "/y" }] }]);
});

test("footer is in EMPTY_MEANS_BUILTIN: empty is filled and reported, absent stays absent and resolves built-in", () => {
    assert.ok((EMPTY_MEANS_BUILTIN as readonly string[]).includes("footer"));
    const empty = fillEmptyCollections({ ...v13, footer: [] });
    assert.deepEqual(empty.filled, ["nav", "footer"]);
    assert.equal(empty.snapshot.footer, builtinFooter);
    assert.equal(resolveFooter(empty.snapshot.footer), BUILTIN_FOOTER);
    const absent = fillEmptyCollections({ ...v12, nav: v13.footer! });
    assert.deepEqual(absent.filled, []);
    assert.equal(absent.snapshot.footer, undefined);
    assert.equal(resolveFooter(absent.snapshot.footer, hiddenAnchors(absent.snapshot)), BUILTIN_FOOTER);
    const published = fillEmptyCollections(v13);
    assert.equal(published.snapshot.footer, v13.footer);
});

test("the fallback snapshot carries the built-in footer and still validates", () => {
    assert.equal(fallbackSnapshot.footer, builtinFooter);
    assert.ok(validateSnapshot(fallbackSnapshot).ok);
    assert.ok(builtinFooter.length <= FOOTER_CATALOG.maxGroups);
    for (const g of builtinFooter) for (const l of [g, ...(g.children ?? [])]) assert.ok(l.label.length <= FOOTER_CATALOG.labelMaxLength);
});

test("the contract: footer optional, at most 12 groups, hrefs are paths or https", () => {
    assert.ok(validateSnapshot(v13).ok);
    assert.ok(validateSnapshot(v12).ok, "pre-v1.3 snapshots stay valid");
    const group = (i: number) => ({ id: `g${i}`, label: `G${i}`, href: "/", order: i });
    assert.equal(validateSnapshot({ ...v13, footer: Array.from({ length: 13 }, (_, i) => group(i)) }).ok, false);
    assert.equal(validateSnapshot({ ...v13, footer: [{ ...group(1), href: "http://example.com" }] }).ok, false);
    assert.equal(validateSnapshot({ ...v13, footer: [{ ...group(1), href: "javascript:alert(1)" }] }).ok, false);
    assert.equal(validateSnapshot({ ...v13, footer: [{ ...group(1), href: "/About Us" }] }).ok, false);
});

test("the slot catalog tells Studio ONE about footer and images (v1.3)", () => {
    const c = slotCatalog();
    assert.equal(c.contract, "docs/contracts/website-content.schema.json v1.3");
    assert.equal(c.footer.builtin, builtinFooter);
    assert.equal(c.images.maxVariants, 8);
});
