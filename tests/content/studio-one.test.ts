// A real snapshot from Studio ONE's publish code (a dry run), kept as a
// permanent fixture: tests/fixtures/content/studio-one-dry-run.json. Its ids
// are database UUIDs, not the slugs the built-in content uses, so nothing may
// depend on ids matching. Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { nav, navIcon, resolveNav, type NavItem } from "@/components/clayspace/navData";
import { fallbackSnapshot } from "@/lib/content/fallback";
import { classOfferings, eventOffering, teamGroups } from "@/lib/content/select";
import { teamMetaFor, TEAM_META } from "@/lib/content/builtin/team";
import { validateSnapshot } from "@/lib/content/validate";
import type { ClassAudience, ClassCategory, ContentSnapshot } from "@/lib/content/types";

const dryRun = JSON.parse(readFileSync(join(process.cwd(), "tests/fixtures/content/studio-one-dry-run.json"), "utf8")) as ContentSnapshot;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const withoutId = ({ id: _id, ...rest }: NavItem) => rest;

test("the dry-run fixture is contract-valid and really uses UUID ids", () => {
    const r = validateSnapshot(dryRun);
    assert.ok(r.ok, r.ok ? "" : r.errors.join("\n"));
    assert.ok(dryRun.nav.every((n) => UUID.test(n.id) && (n.children ?? []).every((c) => UUID.test(c.id))));
    assert.ok(dryRun.team.every((p) => UUID.test(p.id)));
    assert.ok(dryRun.classes.every((c) => UUID.test(c.id)));
});

test("resolveNav on Studio ONE's nav: the same icons, blurbs, CTAs, photos and groups as navData", () => {
    const out = resolveNav(dryRun.nav);
    assert.equal(out.length, nav.length);
    assert.deepEqual(out.map((n) => n.icon), nav.map((n) => n.icon));
    assert.equal(out.filter((n) => n.icon === navIcon("about")).length, 1, "only About has the About icon");
    // Everything but the id (the UUID) is navData's, key order included.
    assert.deepStrictEqual(out.map(withoutId), nav.map(withoutId));
    assert.equal(JSON.stringify(out.map(withoutId)), JSON.stringify(nav.map(withoutId)));
    const kids = out.find((n) => n.label === "Kid Camps")!;
    assert.deepEqual(kids.children!.map((c) => c.group), ["Classes", "Classes", "Classes", "Camps & parties", "Camps & parties", "Camps & parties"]);
});

test("nav matching: id, else a unique normalized href, else the label's slug", () => {
    const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
    const out = resolveNav([
        // renamed, href with a trailing slash → Kid Camps by href
        { id: uuid(1), label: "Kids & Teens", href: "/camps/", order: 10, children: [
            // renamed child: its href is unique among Kid Camps' children
            { id: uuid(2), label: "Summer Camp", href: "/clay-camp/", order: 10 },
            // href moved, label kept → found by the label's slug
            { id: uuid(3), label: "Clay Date", href: "/somewhere-new", order: 20 },
        ] },
        // href nobody has → found by the label's slug ("Café" → cafe)
        { id: uuid(4), label: "Café", href: "/coffee", order: 20 },
        // about's children compare with the fragment: /about#team is not /about#faq
        { id: uuid(5), label: "About us", href: "/about#story", order: 30, children: [
            { id: uuid(6), label: "People", href: "/about#team", order: 10 },
        ] },
        // nothing matches → a plain link with the default icon
        { id: uuid(7), label: "Gallery", href: "/gallery", order: 40 },
    ]);
    assert.equal(out[0].icon, navIcon("camps"));
    assert.equal(out[0].blurb, nav.find((n) => n.id === "kid-camps")!.blurb);
    assert.deepEqual(out[0].children, [
        { label: "Summer Camp", href: "/clay-camp/", group: "Camps & parties" },
        { label: "Clay Date", href: "/somewhere-new", group: "Camps & parties" },
    ]);
    assert.equal(out[1].icon, navIcon("cafe"));
    assert.equal(out[2].icon, navIcon("about"));
    assert.equal(out[2].cta, nav.find((n) => n.id === "about")!.cta);
    assert.deepEqual(out[3], { id: uuid(7), label: "Gallery", href: "/gallery", icon: navIcon("about") });
});

test("nav matching: an href two built-in children share falls through to the label", () => {
    // "Semester Classes" and "TryNight & ClayDate" are both /classes.
    const kids = nav.find((n) => n.id === "kid-camps")!;
    const builtin: NavItem[] = [{ ...kids, children: [
        { label: "Clay Camp", href: "/camps", group: "Camps & parties" },
        { label: "All Kids Classes", href: "/camps", group: "Classes" },
    ] }];
    const out = resolveNav([{ id: "x", label: "Kids", href: "/camps", order: 1, children: [
        { id: "y", label: "All Kids Classes", href: "/camps", order: 1 },
    ] }], builtin);
    assert.equal(out[0].children![0].group, "Classes");
});

test("team: Studio ONE's people get group and pronouns from code by name when the snapshot leaves them out", () => {
    const bare: ContentSnapshot = { ...dryRun, team: dryRun.team.map(({ group: _g, pronouns: _p, ...p }) => p) };
    assert.deepEqual(teamGroups(bare), teamGroups(fallbackSnapshot));
    assert.deepEqual(teamGroups(dryRun), teamGroups(fallbackSnapshot));
    // Ian Privett holds two roles: name + role tells them apart
    assert.deepEqual(teamMetaFor({ id: "u1", name: "Ian Privett", role: "Assistant Studio Manager" }), TEAM_META["ian-privett-tech"]);
    assert.deepEqual(teamMetaFor({ id: "u2", name: "Ian Privett", role: "Adult + Youth Instructor" }), TEAM_META["ian-privett"]);
    // a name two built-in people share, with a new role, is not guessed
    assert.equal(teamMetaFor({ id: "u3", name: "Ian Privett", role: "Glaze Lead" }), undefined);
    assert.equal(teamMetaFor({ id: "u4", name: "Someone New", role: "Studio Tech" }), undefined);
});

test("classes: Studio ONE's classes render the same cards as the built-in ones", () => {
    const sections: [ClassAudience, ClassCategory, { ctaLabel: string; defaultHref?: string }][] = [
        ["adult", "class", { ctaLabel: "Book", defaultHref: "#book" }],
        ["adult", "tryday", { ctaLabel: "Book" }],
        ["adult", "workshop", { ctaLabel: "Register" }],
        ["kids", "camp", { ctaLabel: "Book", defaultHref: "#book" }],
        ["kids", "class", { ctaLabel: "Enroll" }],
    ];
    // The dry run edited one title to prove the publish path ("… E2E").
    const unmarked = (cards: ReturnType<typeof classOfferings>) => cards.map((c) => ({ ...c, title: c.title.replace(/ E2E$/, "") }));
    for (const [audience, category, opts] of sections) {
        assert.deepEqual(unmarked(classOfferings(dryRun, audience, category, opts)), classOfferings(fallbackSnapshot, audience, category, opts), `${audience} · ${category}`);
    }
});

test("events: the photo keeps its alt text, and a body becomes the Details text", () => {
    const e = dryRun.events[0];
    const card = eventOffering(e);
    assert.deepEqual(card.photo, { src: e.image!.url, alt: "E2E glaze night photo", width: 1200, height: 800 });
    assert.equal(card.more, undefined);
    assert.equal(eventOffering({ ...e, body: "Bring an apron.\nGlazes provided." }).more, "Bring an apron.\nGlazes provided.");
    assert.equal(eventOffering({ ...e, body: "  " }).more, undefined);
});

test("team: a published photo and bio ride along as the row's fourth element; none → three elements", () => {
    const team = [{ ...dryRun.team[0], bio: "Founded Clay Space in 2006.", photo: { url: "https://cdn.example.test/janine sopp.jpg", alt: "Janine at the wheel", width: 800, height: 800 } }];
    const [row] = teamGroups({ ...dryRun, team })[0].people;
    assert.deepEqual(row, ["Janine Sopp", "she/her", "Founding Director, Owner", {
        photo: { src: "https://cdn.example.test/janine%20sopp.jpg", alt: "Janine at the wheel", width: 800, height: 800 },
        bio: "Founded Clay Space in 2006.",
    }]);
    assert.ok(teamGroups(fallbackSnapshot).every((g) => g.people.every((p) => p.length === 3)));
});
