// The daily rebuild (WBS X2): scripts/cron/daily-rebuild.mjs and its workflow.
// The deploy hook is mocked; nothing here touches the network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import * as script from "../scripts/cron/daily-rebuild.mjs";

// The script is plain JS (the workflow runs it without npm ci); this is its shape.
type Decision = { fire: boolean; why?: string; error?: string };
type Fetch = (url: string, init: { method?: string; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
const { DEFAULT_AT, checkHook, decide, localTime, run, scheduledInstant } = script as unknown as {
    DEFAULT_AT: string;
    checkHook(url: string | undefined): string | null;
    decide(o: { eventName?: string; schedule?: string; now: Date; at?: string; timeZone?: string }): Decision;
    localTime(d: Date, tz?: string): string;
    scheduledInstant(cron: string, now: Date): Date | null;
    run(env: Record<string, string | undefined>, o?: { fetch?: Fetch; now?: Date; log?: (l: string) => void; retries?: number; retryDelayMs?: number }): Promise<number>;
};

const HOOK = "https://api.vercel.com/v1/integrations/deploy/prj_fixture/SECRETPART";
const WORKFLOW = readFileSync(join(process.cwd(), ".github/workflows/daily-rebuild.yml"), "utf8");
const CRONS = [...WORKFLOW.matchAll(/-\s*cron:\s*"([^"]+)"/g)].map((m) => m[1]);
const AT = /REBUILD_AT:\s*"(\d{2}:\d{2})"/.exec(WORKFLOW)?.[1];

type Call = { url: string; init: { method?: string } };
const hook = (...answers: Array<number | Error>) => {
    const calls: Call[] = [];
    const fetch = (url: string, init: { method?: string }) => {
        calls.push({ url, init });
        const a = answers[Math.min(calls.length - 1, answers.length - 1)];
        if (a instanceof Error) return Promise.reject(a);
        return Promise.resolve({ ok: a >= 200 && a < 300, status: a, json: () => Promise.resolve({ job: { id: "job_1" } }) });
    };
    return { fetch, calls };
};
const logs = () => { const lines: string[] = []; return { lines, log: (l: string) => { lines.push(l); } }; };

// Dates either side of DST: winter is EST (UTC-5), summer EDT (UTC-4).
const WINTER = new Date("2026-12-18T05:17:40Z");
const SUMMER = new Date("2027-07-01T04:17:40Z");

test("workflow: two daily schedules and REBUILD_AT agree — exactly one fires on every day of the year", () => {
    assert.equal(CRONS.length, 2);
    assert.equal(AT, DEFAULT_AT);
    for (let day = 0; day < 366; day++) {
        const noonUtc = new Date(Date.UTC(2027, 0, 1 + day, 12));
        const fired: string[] = CRONS.filter((cron) => {
            const at = scheduledInstant(cron, noonUtc)!;
            return decide({ eventName: "schedule", schedule: cron, now: new Date(at.getTime() + 60_000), at: AT }).fire;
        });
        assert.equal(fired.length, 1, `${noonUtc.toISOString().slice(0, 10)}: ${fired.length} schedules fire`);
    }
});

test("timezone: 00:17 New York is 05:17 UTC in winter and 04:17 UTC in summer", () => {
    assert.equal(localTime(new Date("2026-12-18T05:17:00Z")), "00:17");
    assert.equal(localTime(new Date("2027-07-01T04:17:00Z")), "00:17");
    assert.equal(decide({ eventName: "schedule", schedule: "17 5 * * *", now: WINTER }).fire, true);
    assert.equal(decide({ eventName: "schedule", schedule: "17 4 * * *", now: WINTER }).fire, false);
    assert.equal(decide({ eventName: "schedule", schedule: "17 4 * * *", now: SUMMER }).fire, true);
    assert.equal(decide({ eventName: "schedule", schedule: "17 5 * * *", now: new Date("2027-07-01T05:17:40Z") }).fire, false);
});

test("a run GitHub starts late is judged by its schedule, not the clock", () => {
    // Winter slot 05:17 UTC started 2h40m late: still fires; the summer slot still skips.
    const late = new Date("2026-12-18T07:57:00Z");
    assert.equal(decide({ eventName: "schedule", schedule: "17 5 * * *", now: late }).fire, true);
    assert.equal(decide({ eventName: "schedule", schedule: "17 4 * * *", now: late }).fire, false);
});

test("a schedule it cannot read is a configuration error, not a silent skip", () => {
    assert.match(decide({ eventName: "schedule", schedule: "*/5 * * * *", now: WINTER }).error ?? "", /cannot read the schedule/);
    assert.match(decide({ eventName: "schedule", schedule: "17 5 * * *", now: WINTER, at: "7am" }).error ?? "", /HH:MM/);
});

test("manual runs (workflow_dispatch) always fire", () => {
    assert.equal(decide({ eventName: "workflow_dispatch", schedule: "", now: WINTER }).fire, true);
});

test("hook URL: missing → exit 2 without calling anything; http refused", async () => {
    for (const url of [undefined, "", "   "]) {
        const h = hook(201); const l = logs();
        assert.equal(await run({ EVENT_NAME: "workflow_dispatch", DEPLOY_HOOK_URL: url }, { fetch: h.fetch, log: l.log }), 2);
        assert.equal(h.calls.length, 0);
        assert.match(l.lines.join("\n"), /VERCEL_DEPLOY_HOOK_URL/);
    }
    assert.match(checkHook("http://api.vercel.com/x")!, /https/);
    assert.match(checkHook("not a url")!, /not a URL/);
    assert.equal(checkHook(HOOK), null);
});

test("the right slot POSTs the hook once and logs the host, never the URL", async () => {
    const h = hook(201); const l = logs();
    const code = await run({ EVENT_NAME: "schedule", EVENT_SCHEDULE: "17 5 * * *", DEPLOY_HOOK_URL: HOOK }, { fetch: h.fetch, now: WINTER, log: l.log });
    assert.equal(code, 0);
    assert.equal(h.calls.length, 1);
    assert.equal(h.calls[0].url, HOOK);
    assert.equal(h.calls[0].init.method, "POST");
    const out = l.lines.join("\n");
    assert.match(out, /fired .*api\.vercel\.com answered 201, job job_1/);
    assert.ok(!out.includes("SECRETPART") && !out.includes("prj_fixture"), "hook path must not reach the log");
});

test("the other slot skips without calling the hook", async () => {
    const h = hook(201); const l = logs();
    assert.equal(await run({ EVENT_NAME: "schedule", EVENT_SCHEDULE: "17 4 * * *", DEPLOY_HOOK_URL: HOOK }, { fetch: h.fetch, now: WINTER, log: l.log }), 0);
    assert.equal(h.calls.length, 0);
    assert.match(l.lines[0], /skip: .*23:17/);
});

test("dry run decides but does not call", async () => {
    const h = hook(201);
    assert.equal(await run({ EVENT_NAME: "workflow_dispatch", DEPLOY_HOOK_URL: HOOK, DRY_RUN: "1" }, { fetch: h.fetch, log: () => {} }), 0);
    assert.equal(h.calls.length, 0);
});

test("5xx and network errors retry; a 4xx (bad or revoked hook) fails at once", async () => {
    const flaky = hook(502, new Error("ECONNRESET"), 201);
    assert.equal(await run({ EVENT_NAME: "workflow_dispatch", DEPLOY_HOOK_URL: HOOK }, { fetch: flaky.fetch, log: () => {}, retryDelayMs: 1 }), 0);
    assert.equal(flaky.calls.length, 3);

    const down = hook(503);
    assert.equal(await run({ EVENT_NAME: "workflow_dispatch", DEPLOY_HOOK_URL: HOOK }, { fetch: down.fetch, log: () => {}, retryDelayMs: 1 }), 1);
    assert.equal(down.calls.length, 3);

    const revoked = hook(404); const l = logs();
    assert.equal(await run({ EVENT_NAME: "workflow_dispatch", DEPLOY_HOOK_URL: HOOK }, { fetch: revoked.fetch, log: l.log, retryDelayMs: 1 }), 1);
    assert.equal(revoked.calls.length, 1);
    assert.ok(!l.lines.join("\n").includes("SECRETPART"));
});
