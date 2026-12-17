// Published nav over navData.ts. Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { nav, navIcon, resolveNav } from "@/components/clayspace/navData";
import type { ContentSnapshot } from "@/lib/content/types";

const valid = JSON.parse(readFileSync(join(process.cwd(), "tests/fixtures/content/valid-snapshot.json"), "utf8")) as ContentSnapshot;

test("no published nav → navData unchanged", () => {
    assert.equal(resolveNav(undefined), nav);
    assert.equal(resolveNav([]), nav);
});

test("every built-in nav item has a unique id", () => {
    const ids = nav.map((n) => n.id);
    assert.equal(new Set(ids).size, ids.length);
});

test("published nav sets labels, order and links; code keeps icons, panels and groups", () => {
    const out = resolveNav(valid.nav);
    assert.deepEqual(out.map((n) => n.label), ["Adult Classes", "Kids", "Gift Cards"]);

    const classes = out[0];
    const builtinClasses = nav.find((n) => n.id === "classes")!;
    assert.equal(classes.icon, builtinClasses.icon);
    assert.equal(classes.blurb, builtinClasses.blurb);
    assert.deepEqual(classes.children, [
        { label: "Semester Classes", href: "/classes" },
        { label: "Workshops", href: "/workshops" },
    ]);

    // sub-menu groups survive, matched by slug(label) or href
    assert.deepEqual(out[1].children, [
        { label: "All Kids Classes", href: "/camps", group: "Classes" },
        { label: "Clay Camp", href: "/clay-camp", group: "Camps & parties" },
    ]);

    // an unknown, childless item is a plain link with a default icon
    assert.deepEqual(out[2], { id: "gift-cards", label: "Gift Cards", icon: navIcon("about"), href: "/gift-cards" });
});
