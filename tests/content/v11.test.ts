// Contract v1.1 on the site, the empty-collection rule and the cache-busting
// query parameter: src/lib/content. Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";

import {
    EMPTY_MEANS_BUILTIN, cacheBustedUrl, describe as describeLoad, describeFilled, fillEmptyCollections, resolveContent, type LoaderDeps,
} from "@/lib/content/load";
import { validateSnapshot } from "@/lib/content/validate";
import { fallbackSnapshot } from "@/lib/content/fallback";
import { builtinNav } from "@/lib/content/builtin/nav";
import { TEAM_META } from "@/lib/content/builtin/team";
import { eventOffering, teamGroups, upcomingEvents } from "@/lib/content/select";
import { nav, resolveNav } from "@/components/clayspace/navData";
import type { ContentNavItem, ContentSnapshot } from "@/lib/content/types";

const FIXTURES = join(process.cwd(), "tests/fixtures/content");
const V11 = join(FIXTURES, "valid-v11-snapshot.json");
const EMPTY = join(FIXTURES, "valid-empty-collections.json");
const v11Text = readFileSync(V11, "utf8");
const v11 = JSON.parse(v11Text) as ContentSnapshot;
const validText = readFileSync(join(FIXTURES, "valid-snapshot.json"), "utf8");

/* ---- fallback snapshot: full, contract-valid, renders as before ---------- */

test("fallback snapshot as JSON (npm run content:fallback) validates", () => {
    const r = validateSnapshot(JSON.parse(JSON.stringify(fallbackSnapshot)));
    assert.ok(r.ok, r.ok ? "" : r.errors.join("\n"));
});

test("fallback nav is navData in contract shape, and resolves back to navData exactly", () => {
    assert.equal(fallbackSnapshot.nav, builtinNav);
    assert.equal(builtinNav.length, nav.length);
    const resolved = resolveNav(builtinNav);
    assert.deepStrictEqual(resolved, nav);
    // same key order too, so the RSC flight data in the HTML is unchanged
    assert.equal(JSON.stringify(resolved), JSON.stringify(nav));
});

test("fallback nav carries the in-page anchors, and sibling ids are unique", () => {
    const all = (items: ContentNavItem[]): ContentNavItem[] => items.flatMap((i) => [i, ...all(i.children ?? [])]);
    assert.ok(all(builtinNav).some((i) => i.href === "/about#team"));
    for (const list of [builtinNav, ...builtinNav.map((i) => i.children ?? [])]) {
        const ids = list.map((i) => i.id);
        assert.equal(new Set(ids).size, ids.length, ids.join(", "));
    }
});

test("fallback team carries group and pronouns that match TEAM_META", () => {
    for (const p of fallbackSnapshot.team) {
        assert.deepEqual({ group: p.group, pronouns: p.pronouns }, TEAM_META[p.id], p.id);
    }
});

/* ---- person.group / person.pronouns ------------------------------------- */

test("team: snapshot group and pronouns win; absent → TEAM_META; new groups before the trailing Team group", () => {
    const groups = teamGroups(v11);
    assert.deepEqual(groups.map((g) => g.title), ["Admin Team", "Tech Team", "Residents", "Team"]);
    assert.deepEqual(groups[0].people, [["Janine Sopp", "she/her", "Founder & Director"]]); // from TEAM_META
    assert.deepEqual(groups[1].people, [["Michael Gundlach", "he/they", "Studio Manager"]]); // moved by the snapshot
    assert.deepEqual(groups[2].people, [
        ["Fixture Resident", "they/them", "Artist in Residence"],
        ["Fixture Quiet", "", "Studio Monitor"], // an empty pronouns string means none shown
    ]);
    assert.deepEqual(groups[3].people, [["Fixture Newhire", "", "Studio Tech"]]);
});

test("team: a blank group falls back to TEAM_META", () => {
    const s = { ...v11, team: [{ id: "janine-sopp", name: "Janine Sopp", role: "Director", order: 1, group: "  " }] };
    assert.deepEqual(teamGroups(s).map((g) => g.title), ["Admin Team"]);
});

/* ---- event.whenLabel ---------------------------------------------------- */

test("events: whenLabel replaces the formatted date; a blank one does not", () => {
    const up = upcomingEvents(v11, new Date("2026-12-17T00:00:00Z"));
    assert.deepEqual(up.map((e) => e.id), ["fixture-friday-social", "fixture-blank-label"]);
    assert.equal(eventOffering(up[0]).meta, "Every Friday, 7pm · The café");
    assert.equal(eventOffering(up[1]).meta, "Thu, Feb 14 · 6:00 PM");
    // startsAt still decides whether it is listed
    assert.equal(upcomingEvents(v11, new Date("2031-01-01T00:00:00Z")).length, 0);
});

/* ---- nav #fragments ------------------------------------------------------ */

test("nav: #fragment hrefs pass through, and children keep their groups", () => {
    const out = resolveNav(v11.nav);
    assert.deepEqual(out.map((n) => n.label), ["About", "Coffee"]);
    assert.deepEqual(out[0].children, [
        { label: "Meet the Team", href: "/about#team" },
        { label: "FAQ", href: "/about#faq" },
    ]);
    assert.equal(out[0].icon, nav.find((n) => n.id === "about")!.icon);
    assert.equal(out[1].href, "/cafe#coffee");
});

test("nav: a child's group is matched by slug before href; a shared href alone decides nothing", () => {
    const builtin = [{ id: "x", label: "X", icon: "i", children: [
        { label: "First", href: "/same", group: "A" },
        { label: "Second", href: "/same", group: "B" },
    ] }];
    const out = resolveNav([{ id: "x", label: "X", href: "/same", order: 1, children: [
        { id: "second", label: "Second", href: "/same", order: 1 },
        { id: "renamed", label: "Renamed", href: "/same", order: 2 },
    ] }], builtin);
    // "Renamed" has /same, which two built-in children share: no group is guessed.
    assert.deepEqual(out[0].children?.map((c) => c.group), ["B", undefined]);
});

/* ---- empty-collection rule ---------------------------------------------- */

test("rule: classes, team and nav fall back when empty; events do not", () => {
    assert.deepEqual([...EMPTY_MEANS_BUILTIN], ["classes", "team", "nav", "footer"]);
});

test("empty classes, team and nav → built-in ones, one extra [content] line; empty events stay empty", async () => {
    const c = await resolveContent({ CONTENT_SNAPSHOT_FILE: EMPTY });
    assert.equal(c.source, "file");
    assert.equal(c.snapshot.snapshotId, "fixture-empty-0001");
    assert.equal(c.snapshot.classes, fallbackSnapshot.classes);
    assert.equal(c.snapshot.team, fallbackSnapshot.team);
    assert.equal(c.snapshot.nav, fallbackSnapshot.nav);
    assert.deepEqual(c.snapshot.events, []);
    assert.equal(c.snapshot.pages[0].blocks["hero.title"], "Only copy was published.");
    assert.deepEqual(c.filled, ["classes", "team", "nav"]);
    assert.match(describeLoad(c), /^\[content\] Using snapshot fixture-empty-0001 from CONTENT_SNAPSHOT_FILE/);
    assert.equal(describeFilled(c), "[content] Snapshot fixture-empty-0001 has no classes, team, nav: using the built-in ones (EMPTY_MEANS_BUILTIN).");
});

test("a full snapshot is untouched by the rule and logs no extra line", async () => {
    const c = await resolveContent({ CONTENT_SNAPSHOT_FILE: V11 });
    assert.equal(c.filled, undefined);
    assert.equal(describeFilled(c), undefined);
    assert.equal(fillEmptyCollections(v11).snapshot, v11);
});

test("only the empty collection is filled", () => {
    const { snapshot, filled } = fillEmptyCollections({ ...v11, team: [] });
    assert.deepEqual(filled, ["team"]);
    assert.equal(snapshot.team, fallbackSnapshot.team);
    assert.equal(snapshot.classes, v11.classes);
    assert.equal(describeFilled({ snapshot, source: "url", filled }), "[content] Snapshot fixture-v11-0001 has no team: using the built-in list (EMPTY_MEANS_BUILTIN).");
});

test("the fallback itself never triggers the rule", async () => {
    const c = await resolveContent({});
    assert.equal(c.filled, undefined);
    assert.equal(fillEmptyCollections(fallbackSnapshot).filled.length, 0);
});

/* ---- cache-busting query parameter --------------------------------------- */

test("cacheBustedUrl: appends build=<ms>; keeps other params; leaves build= and signed URLs alone", () => {
    assert.equal(cacheBustedUrl("https://x.public.blob.vercel-storage.com/content/snapshot.json", 1766000000000),
        "https://x.public.blob.vercel-storage.com/content/snapshot.json?build=1766000000000");
    assert.equal(cacheBustedUrl("https://studio.example.com/s.json?v=2", 5), "https://studio.example.com/s.json?v=2&build=5");
    for (const url of [
        "https://studio.example.com/s.json?build=pinned",
        "https://studio.example.com/s.json?sig=secret",
        "https://bucket.s3.amazonaws.com/s.json?X-Amz-Signature=abc&X-Amz-Expires=60",
        "https://studio.example.com/s.json?token=abc",
        "https://storage.googleapis.com/b/s.json?X-Goog-Credential=abc",
    ]) assert.equal(cacheBustedUrl(url, 5), url);
    assert.equal(cacheBustedUrl("not a url", 5), "not a url");
});

test("the fetch goes to the cache-busted URL; the log shows only the origin", async () => {
    const calls: string[] = [];
    const deps: LoaderDeps = {
        fetch: (url) => { calls.push(url); return Promise.resolve({ ok: false, status: 503, text: () => Promise.resolve("") }); },
        readFile: () => Promise.reject(new Error("unused")),
        timeoutMs: 1000,
        now: () => 1766000000000,
    };
    const c = await resolveContent({ CONTENT_SNAPSHOT_URL: "https://studio.example.com/private/s.json" }, deps);
    assert.deepEqual(calls, ["https://studio.example.com/private/s.json?build=1766000000000"]);
    assert.equal(describeLoad(c), "[content] Using built-in content: CONTENT_SNAPSHOT_URL (https://studio.example.com) answered HTTP 503.");
});

test("default network path sends ?build=<timestamp> to a real server, across a redirect", async () => {
    const seen: string[] = [];
    const server = createServer((req, res) => {
        seen.push(req.url ?? "");
        const url = new URL(req.url ?? "/", "http://x");
        if (url.pathname === "/moved") { res.writeHead(302, { location: "/snapshot.json" }); res.end(); return; }
        if (url.pathname === "/snapshot.json" && url.searchParams.has("build")) {
            res.writeHead(200, { "content-type": "application/json" }); res.end(validText); return;
        }
        res.writeHead(404); res.end("stale copy: no build parameter");
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const { port } = server.address() as { port: number };
    try {
        const before = Date.now();
        const direct = await resolveContent({ CONTENT_SNAPSHOT_URL: `http://127.0.0.1:${port}/snapshot.json` });
        const after = Date.now();
        assert.equal(direct.source, "url");
        const build = Number(new URL(seen[0], "http://x").searchParams.get("build"));
        assert.ok(build >= before && build <= after, `build=${build} is not the fetch time`);

        // The parameter is carried across a redirect (this server answers 404 without it).
        seen.length = 0;
        const moved = await resolveContent({ CONTENT_SNAPSHOT_URL: `http://127.0.0.1:${port}/moved` });
        assert.equal(moved.source, "url");
        assert.match(seen[0], /^\/moved\?build=\d{13}$/);
        assert.equal(seen[1], seen[0].replace("/moved", "/snapshot.json"));

        // A URL that pins its own build parameter is sent unchanged.
        seen.length = 0;
        await resolveContent({ CONTENT_SNAPSHOT_URL: `http://127.0.0.1:${port}/snapshot.json?build=pinned` });
        assert.deepEqual(seen, ["/snapshot.json?build=pinned"]);
    } finally {
        server.close();
    }
});
