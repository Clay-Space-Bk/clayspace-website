#!/usr/bin/env node
/* --------------------------------------------------------------------------
   Daily rebuild (WBS X2): POST the Vercel deploy hook once a day at a fixed
   America/New_York time, so a scheduled item (`visibleFrom`, contract v1.2)
   appears with the first build after its time and past events drop off.

   Run by .github/workflows/daily-rebuild.yml. Plain Node, no dependencies, so
   the workflow needs no `npm ci`.

   Why GitHub Actions and not a Vercel Cron: docs/ARCHITECTURE.md §6,
   "Scheduled publishing and the daily rebuild".

   Time zones. GitHub cron is UTC-only, and New York moves between UTC-5 and
   UTC-4. The workflow carries two schedules, one hour apart; this script
   fires only for the one whose *scheduled* UTC time is REBUILD_AT in New York
   on that date. It decides from the schedule string GitHub reports
   (github.event.schedule), not from the clock, so a run GitHub starts late
   still fires (and the other one still skips). Manual runs always fire.

   Environment:
     DEPLOY_HOOK_URL   required — the Vercel deploy hook (a repo secret). Never printed.
     EVENT_NAME        "schedule" or "workflow_dispatch" (github.event_name)
     EVENT_SCHEDULE    the cron line that triggered the run (github.event.schedule)
     REBUILD_AT        local time "HH:MM", default 00:17
     REBUILD_TZ        default America/New_York
     DRY_RUN           "1": decide and report, but do not call the hook

   Exit codes: 0 fired or skipped as planned; 1 the hook failed; 2 misconfigured.
   -------------------------------------------------------------------------- */

import { pathToFileURL } from "node:url";

export const DEFAULT_AT = "00:17";
export const DEFAULT_TZ = "America/New_York";

/** "HH:MM" of `instant` in `timeZone`. */
export function localTime(instant, timeZone = DEFAULT_TZ) {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(instant);
    const get = (type) => parts.find((p) => p.type === type)?.value ?? "";
    return `${get("hour")}:${get("minute")}`;
}

/**
 * The instant a daily cron line ("M H * * *", UTC) was scheduled for, on the
 * UTC date of `now` — or the day before, if that time is still ahead of `now`
 * (a run GitHub started after midnight UTC for a late-evening slot).
 */
export function scheduledInstant(cron, now) {
    const m = /^\s*(\d{1,2})\s+(\d{1,2})\s+\*\s+\*\s+\*\s*$/.exec(cron ?? "");
    if (!m) return null;
    const [min, hour] = [Number(m[1]), Number(m[2])];
    if (min > 59 || hour > 23) return null;
    const at = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hour, min));
    if (at.getTime() > now.getTime()) at.setUTCDate(at.getUTCDate() - 1);
    return at;
}

/** Whether this run should call the hook, and why. Pure. */
export function decide({ eventName, schedule, now, at = DEFAULT_AT, timeZone = DEFAULT_TZ }) {
    if (!/^\d{2}:\d{2}$/.test(at)) return { fire: false, error: `REBUILD_AT must be HH:MM, got "${at}"` };
    if (eventName !== "schedule") return { fire: true, why: `manual run (${eventName || "no event"})` };
    const instant = scheduledInstant(schedule, now);
    if (!instant) return { fire: false, error: `cannot read the schedule "${schedule}" — expected a daily "M H * * *" line` };
    const local = localTime(instant, timeZone);
    return local === at
        ? { fire: true, why: `schedule "${schedule}" is ${local} in ${timeZone}` }
        : { fire: false, why: `schedule "${schedule}" is ${local} in ${timeZone}, not ${at} — the other schedule covers today` };
}

/** Refuse anything but an https URL; never return the URL itself in a message. */
export function checkHook(url) {
    if (!url || !url.trim()) return "DEPLOY_HOOK_URL is not set (repo secret VERCEL_DEPLOY_HOOK_URL)";
    let u;
    try { u = new URL(url.trim()); } catch { return "DEPLOY_HOOK_URL is not a URL"; }
    if (u.protocol !== "https:") return "DEPLOY_HOOK_URL must be https";
    return null;
}

/** Decide, then POST the hook. Returns the exit code; `log` gets every line. */
export async function run(env, { fetch = globalThis.fetch, now = new Date(), log = console.log, retries = 2, retryDelayMs = 5000 } = {}) {
    const d = decide({ eventName: env.EVENT_NAME, schedule: env.EVENT_SCHEDULE, now, at: env.REBUILD_AT || DEFAULT_AT, timeZone: env.REBUILD_TZ || DEFAULT_TZ });
    if (d.error) { log(`[rebuild] ${d.error}`); return 2; }
    if (!d.fire) { log(`[rebuild] skip: ${d.why}`); return 0; }
    const bad = checkHook(env.DEPLOY_HOOK_URL);
    if (bad) { log(`[rebuild] ${bad}`); return 2; }
    if (env.DRY_RUN === "1") { log(`[rebuild] dry run, would fire: ${d.why}`); return 0; }

    const host = new URL(env.DEPLOY_HOOK_URL.trim()).host;
    for (let attempt = 0; attempt <= retries; attempt++) {
        try {
            const res = await fetch(env.DEPLOY_HOOK_URL.trim(), { method: "POST", signal: AbortSignal.timeout(20_000) });
            if (res.ok) {
                let job = "";
                try { job = (await res.json())?.job?.id ?? ""; } catch { /* body is optional */ }
                log(`[rebuild] fired (${d.why}): ${host} answered ${res.status}${job ? `, job ${job}` : ""}`);
                return 0;
            }
            log(`[rebuild] attempt ${attempt + 1}: ${host} answered ${res.status}`);
            if (res.status < 500 && res.status !== 429) return 1; // a bad or revoked hook will not get better
        } catch (err) {
            log(`[rebuild] attempt ${attempt + 1}: ${host} could not be reached (${err?.name ?? "error"})`);
        }
        if (attempt < retries) await new Promise((r) => setTimeout(r, retryDelayMs * (attempt + 1)));
    }
    return 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
    run(process.env).then((code) => process.exit(code));
}
