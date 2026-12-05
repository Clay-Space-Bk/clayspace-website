/* --------------------------------------------------------------------------
   Sawyer API client — server-side only. Never import this from src/: it
   reads SAWYER_API_KEY, and anything under src/ ships to the browser.

   Two halves:
     - public: storefront / appointment / party / embed URLs, built from the
       same ids the site uses (src/lib/integrations/sawyer.json). No key.
     - api: authenticated calls to Sawyer's API.

   ⚠ The API half is UNCONFIRMED. Sawyer issues API access to providers on
   request; the base URL, auth header and paths below are placeholders shaped
   like a typical REST API. Confirm each against the docs Sawyer sends with
   the key, then fix ENDPOINTS — every call goes through that table, so it is
   the only thing to change. `request()` takes any path for anything not yet
   in the table.

   Env:
     SAWYER_API_KEY     required for api calls
     SAWYER_API_BASE    default https://api.hisawyer.com/v1      (unconfirmed)
     SAWYER_AUTH_HEADER default "Authorization" (sent as "Bearer <key>")
   -------------------------------------------------------------------------- */
import { readFileSync } from "node:fs";

const ids = JSON.parse(
    readFileSync(new URL("../../src/lib/integrations/sawyer.json", import.meta.url), "utf8"),
);

const SITE = `https://www.hisawyer.com/${ids.provider}/schedules`;

export const publicLinks = {
    provider: ids.provider,
    storefront: () => SITE,
    giftCards: () => `${SITE}/gift_cards`,
    appointment(key) {
        const a = ids.appointments[key];
        if (!a) throw new Error(`Unknown appointment "${key}". Known: ${Object.keys(ids.appointments).join(", ")}`);
        return `${SITE}/appointments/${a.id}/?access=${a.access}`;
    },
    party(key) {
        const id = ids.parties[key];
        if (!id) throw new Error(`Unknown party "${key}". Known: ${Object.keys(ids.parties).join(", ")}`);
        return `${SITE}/parties/${id}`;
    },
    embedScript(key) {
        const id = ids.embeds[key];
        if (!id) throw new Error(`Unknown embed "${key}". Known: ${Object.keys(ids.embeds).join(", ")}`);
        return `https://www.hisawyer.com/embed/${id}.js`;
    },
    /** Everything the site links to, in one object. */
    all() {
        const map = (o, fn) => Object.fromEntries(Object.keys(o).map((k) => [k, fn(k)]));
        return {
            storefront: SITE,
            giftCards: `${SITE}/gift_cards`,
            embeds: map(ids.embeds, (k) => publicLinks.embedScript(k)),
            appointments: map(ids.appointments, (k) => publicLinks.appointment(k)),
            parties: map(ids.parties, (k) => publicLinks.party(k)),
        };
    },
};

/** Path templates. ⚠ Placeholders — confirm against Sawyer's API docs. */
export const ENDPOINTS = {
    activities: "/providers/{provider}/activities",
    schedules: "/providers/{provider}/schedules",
    sessions: "/schedules/{scheduleId}/sessions",
    registrations: "/providers/{provider}/registrations",
    registration: "/registrations/{registrationId}",
    customers: "/providers/{provider}/customers",
    customer: "/customers/{customerId}",
};

export class SawyerError extends Error {
    constructor(message, status, body) {
        super(message);
        this.status = status;
        this.body = body;
    }
}

export function createClient({
    apiKey = process.env.SAWYER_API_KEY,
    base = process.env.SAWYER_API_BASE || "https://api.hisawyer.com/v1",
    authHeader = process.env.SAWYER_AUTH_HEADER || "Authorization",
    provider = ids.provider,
    fetchImpl = globalThis.fetch,
} = {}) {
    const fill = (tpl, params = {}) =>
        tpl.replace(/\{(\w+)\}/g, (_, k) => {
            const v = k === "provider" ? params.provider ?? provider : params[k];
            if (v == null || v === "") throw new Error(`Missing path parameter "${k}"`);
            return encodeURIComponent(String(v));
        });

    async function request(method, path, { query, body } = {}) {
        if (!apiKey) throw new SawyerError("SAWYER_API_KEY is not set.", 0);
        const url = new URL(base.replace(/\/$/, "") + (path.startsWith("/") ? path : `/${path}`));
        for (const [k, v] of Object.entries(query ?? {})) if (v != null && v !== "") url.searchParams.set(k, String(v));
        const headers = { Accept: "application/json" };
        headers[authHeader] = authHeader.toLowerCase() === "authorization" ? `Bearer ${apiKey}` : apiKey;
        if (body !== undefined) headers["Content-Type"] = "application/json";
        const res = await fetchImpl(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
        const text = await res.text();
        let data;
        try { data = text ? JSON.parse(text) : null; } catch { data = text; }
        if (!res.ok) throw new SawyerError(`Sawyer ${method} ${url.pathname} → ${res.status}`, res.status, data);
        return data;
    }

    const get = (name, params, query) => request("GET", fill(ENDPOINTS[name], params), { query });

    return {
        configured: Boolean(apiKey),
        base,
        request,
        listActivities: (query) => get("activities", {}, query),
        listSchedules: (query) => get("schedules", {}, query),
        listSessions: (scheduleId, query) => get("sessions", { scheduleId }, query),
        listRegistrations: (query) => get("registrations", {}, query),
        getRegistration: (registrationId) => get("registration", { registrationId }),
        listCustomers: (query) => get("customers", {}, query),
        getCustomer: (customerId) => get("customer", { customerId }),
    };
}
