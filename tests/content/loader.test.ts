// Content loader: src/lib/content. Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe as describeLoad, resolveContent, type LoaderDeps } from "@/lib/content/load";
import { validateSnapshot } from "@/lib/content/validate";
import { fallbackSnapshot } from "@/lib/content/fallback";
import { copyFrom, programCopyFrom } from "@/lib/content/copy";
import { classOfferings, teamGroups, upcomingEvents, eventOffering } from "@/lib/content/select";
import { sawyerUrl } from "@/lib/integrations";
import type { ContentSnapshot } from "@/lib/content/types";

const FIXTURES = join(process.cwd(), "tests/fixtures/content");
const VALID = join(FIXTURES, "valid-snapshot.json");
const INVALID = join(FIXTURES, "invalid-snapshot.json");
const NOT_JSON = join(FIXTURES, "not-json.txt");
const validText = readFileSync(VALID, "utf8");
const valid = JSON.parse(validText) as ContentSnapshot;

/** Fake network: records calls, answers with `respond`. */
const net = (respond: () => Promise<{ ok: boolean; status: number; text(): Promise<string> }>) => {
    const calls: string[] = [];
    const deps: LoaderDeps = {
        fetch: (url) => { calls.push(url); return respond(); },
        readFile: (p) => Promise.resolve(readFileSync(p, "utf8")),
        timeoutMs: 1000,
    };
    return { deps, calls };
};
const answer = (status: number, body: string) => () => Promise.resolve({ ok: status >= 200 && status < 300, status, text: () => Promise.resolve(body) });

test("fallback snapshot validates against the contract", () => {
    const r = validateSnapshot(fallbackSnapshot);
    assert.ok(r.ok, r.ok ? "" : r.errors.join("\n"));
});

test("fallback ids are unique per collection", () => {
    for (const list of [fallbackSnapshot.classes, fallbackSnapshot.team]) {
        const ids = list.map((x) => x.id);
        assert.equal(new Set(ids).size, ids.length);
    }
});

test("no settings → fallback, with the reason", async () => {
    const c = await resolveContent({});
    assert.equal(c.source, "fallback");
    assert.equal(c.snapshot, fallbackSnapshot);
    assert.match(describeLoad(c), /^\[content\] Using built-in content: CONTENT_SNAPSHOT_URL is not set\.$/);
});

test("valid file → that snapshot", async () => {
    const c = await resolveContent({ CONTENT_SNAPSHOT_FILE: VALID });
    assert.equal(c.source, "file");
    assert.equal(c.snapshot.snapshotId, "fixture-valid-0001");
    assert.match(describeLoad(c), /Using snapshot fixture-valid-0001 from CONTENT_SNAPSHOT_FILE/);
});

test("file wins over URL; the URL is not fetched", async () => {
    const { deps, calls } = net(answer(200, validText));
    const c = await resolveContent({ CONTENT_SNAPSHOT_FILE: VALID, CONTENT_SNAPSHOT_URL: "https://studio.example.com/s.json" }, deps);
    assert.equal(c.source, "file");
    assert.equal(calls.length, 0);
});

for (const [name, env, pattern] of [
    ["missing file", { CONTENT_SNAPSHOT_FILE: join(FIXTURES, "nope.json") }, /could not be read \(ENOENT\)/],
    ["invalid JSON file", { CONTENT_SNAPSHOT_FILE: NOT_JSON }, /is not valid JSON/],
    ["schema failure", { CONTENT_SNAPSHOT_FILE: INVALID }, /does not match .*schemaVersion must be equal to constant/],
    ["non-http URL", { CONTENT_SNAPSHOT_URL: "ftp://example.com/s.json" }, /not an http\(s\) URL/],
] as const) {
    test(`${name} → fallback`, async () => {
        const c = await resolveContent(env);
        assert.equal(c.source, "fallback");
        assert.equal(c.snapshot, fallbackSnapshot);
        assert.match(c.reason ?? "", pattern);
    });
}

test("valid URL → that snapshot, fetched once", async () => {
    const { deps, calls } = net(answer(200, validText));
    const c = await resolveContent({ CONTENT_SNAPSHOT_URL: "https://studio.example.com/s.json?sig=secret" }, deps);
    assert.equal(c.source, "url");
    assert.equal(c.snapshot.snapshotId, "fixture-valid-0001");
    assert.deepEqual(calls, ["https://studio.example.com/s.json?sig=secret"]);
});

for (const [name, respond, pattern] of [
    ["non-200", answer(503, "down"), /answered HTTP 503/],
    ["network error", () => Promise.reject(new Error("ECONNREFUSED")), /could not be fetched \(ECONNREFUSED\)/],
    ["invalid JSON body", answer(200, "<html>"), /is not valid JSON/],
    ["schema failure", answer(200, readFileSync(INVALID, "utf8")), /does not match/],
] as const) {
    test(`URL ${name} → fallback, and the log never shows the query string`, async () => {
        const { deps } = net(respond);
        const c = await resolveContent({ CONTENT_SNAPSHOT_URL: "https://studio.example.com/s.json?sig=secret" }, deps);
        assert.equal(c.source, "fallback");
        assert.match(c.reason ?? "", pattern);
        assert.doesNotMatch(describeLoad(c), /secret/);
    });
}

test("a throwing dependency never escapes the loader", async () => {
    const deps: LoaderDeps = {
        fetch: () => { throw new Error("sync boom"); },
        readFile: () => { throw new Error("sync boom"); },
        timeoutMs: 10,
    };
    for (const env of [{ CONTENT_SNAPSHOT_URL: "https://x.example.com" }, { CONTENT_SNAPSHOT_FILE: "/x" }]) {
        const c = await resolveContent(env, deps);
        assert.equal(c.source, "fallback");
    }
});

test("fallback renders today's cards: /classes, Sawyer links unchanged", () => {
    const semester = classOfferings(fallbackSnapshot, "adult", "class", { ctaLabel: "Book", defaultHref: "#book" });
    assert.equal(semester.length, 8);
    assert.deepEqual(semester[0], { title: "Exploring Ceramic Techniques", meta: "Foundation · Beginner", price: "$760", href: "#book", ctaLabel: "Book" });
    const tryNights = classOfferings(fallbackSnapshot, "adult", "tryday", { ctaLabel: "Book" });
    assert.ok(tryNights.every((t) => t.href === sawyerUrl.appointment("tryNight")));
    const workshops = classOfferings(fallbackSnapshot, "adult", "workshop", { ctaLabel: "Book" });
    assert.equal(workshops.length, 12);
    assert.ok(workshops.every((w) => w.href === sawyerUrl.storefront()));
    assert.equal(classOfferings(fallbackSnapshot, "kids", "camp", { ctaLabel: "Book", defaultHref: "#book" }).length, 4);
    assert.equal(classOfferings(fallbackSnapshot, "kids", "class", { ctaLabel: "Enroll" }).length, 4);
});

test("fallback team keeps its five groups in order", () => {
    const groups = teamGroups(fallbackSnapshot);
    assert.deepEqual(groups.map((g) => [g.title, g.people.length]), [
        ["Admin Team", 5], ["Instructors", 13], ["Specialty Instructors · TryNights & Private Lessons", 6],
        ["Tech Team", 7], ["Support Staff · Clay Ops, Monitors & Assistants", 12],
    ]);
    assert.deepEqual(groups[0].people[0], ["Janine Sopp", "she/her", "Founding Director, Owner"]);
});

test("snapshot classes: order, durationLabel, bookingUrl over default, photo with alt text", () => {
    const cards = classOfferings(valid, "adult", "class", { ctaLabel: "Book", defaultHref: "#book" });
    assert.deepEqual(cards.map((c) => c.title), ["Center & Throw (Spring 2027)", "Coil & Slab"]);
    assert.equal(cards[0].href, "#book");
    assert.equal(cards[1].meta, "Handbuilding · Beginner–Intermediate · 12 weeks");
    assert.equal(cards[1].href, "https://www.hisawyer.com/clay-space/schedules");
    assert.deepEqual(cards[1].photo, { src: "https://images.example.com/coil%20(1).jpg", alt: "Coil pots drying on a ware board", width: 1200, height: 1200 });
    assert.equal(cards[1].img, undefined);
    assert.equal(cards[0].photo, undefined);
});

test("snapshot team: unknown ids go to a trailing Team group", () => {
    const groups = teamGroups(valid);
    assert.deepEqual(groups.map((g) => g.title), ["Admin Team", "Team"]);
    assert.deepEqual(groups[0].people[0], ["Janine Sopp", "she/her", "Founder & Director"]);
    assert.deepEqual(groups[1].people, [["Fixture Newhire", "", "Studio Tech"]]);
});

test("events: only those not yet ended, soonest first", () => {
    const up = upcomingEvents(valid, new Date("2026-12-17T00:00:00Z"));
    assert.deepEqual(up.map((e) => e.id), ["fixture-open-studio"]);
    const card = eventOffering(up[0]);
    assert.equal(card.meta, "Thu, Feb 14 · 6:00 PM · 275 Calyer Street");
    assert.equal(card.href, "https://tickets.example.com/open-studio");
    assert.equal(upcomingEvents(valid, new Date("2031-01-01T00:00:00Z")).length, 0);
    assert.equal(upcomingEvents(fallbackSnapshot).length, 0);
});

test("copy(): published block, trailing-slash paths, blank and unknown fall back", () => {
    assert.equal(copyFrom(valid, "/", "hero.title", "x"), "Fixture hero line one\nFixture hero line two.");
    assert.equal(copyFrom(valid, "/classes", "lede", "x"), "Fixture lede for the classes page.");
    assert.equal(copyFrom(valid, "/events", "hero.title", "Events"), "Events");
    assert.equal(copyFrom(valid, "/nowhere", "lede", "fallback"), "fallback");
    assert.equal(copyFrom(fallbackSnapshot, "/", "hero.title", "built-in"), "built-in");
    const d = programCopyFrom(valid, "/classes", { kicker: "k", title: "Semester Classes", lede: "", heroImg: "/x.jpg", sections: [] });
    assert.equal(d.title, "Semester Classes");
    assert.equal(d.lede, "Fixture lede for the classes page.");
});

test("default network path: real HTTP GET, follows a redirect, falls back on 500", async () => {
    const { createServer } = await import("node:http");
    let hits = 0;
    const server = createServer((req, res) => {
        hits++;
        const path = new URL(req.url ?? "/", "http://x").pathname; // the loader adds ?build=
        if (path === "/moved") { res.writeHead(302, { location: "/snapshot.json" }); res.end(); return; }
        if (path === "/snapshot.json") { res.writeHead(200, { "content-type": "application/json" }); res.end(validText); return; }
        res.writeHead(500); res.end("no");
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const { port } = server.address() as { port: number };
    try {
        const ok = await resolveContent({ CONTENT_SNAPSHOT_URL: `http://127.0.0.1:${port}/moved` });
        assert.equal(ok.source, "url");
        assert.equal(ok.snapshot.snapshotId, "fixture-valid-0001");
        assert.equal(hits, 2);
        const bad = await resolveContent({ CONTENT_SNAPSHOT_URL: `http://127.0.0.1:${port}/broken` });
        assert.equal(bad.source, "fallback");
        assert.match(bad.reason ?? "", /answered HTTP 500/);
    } finally {
        server.close();
    }
});
