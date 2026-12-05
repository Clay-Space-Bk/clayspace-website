#!/usr/bin/env node
/* --------------------------------------------------------------------------
   Sawyer MCP server — lets Claude (or any MCP client) work with the studio's
   Sawyer account. Zero dependencies: MCP over stdio is newline-delimited
   JSON-RPC 2.0, implemented directly below.

   Registered in .mcp.json at the repo root. Run by hand to check it:
     echo '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | node scripts/sawyer/mcp-server.mjs

   Read-only by default. sawyer_request with a non-GET method is refused
   unless SAWYER_ALLOW_WRITES=1 — registrations and payments are real.
   See client.mjs for env vars and the (unconfirmed) API endpoints.
   -------------------------------------------------------------------------- */
import { createInterface } from "node:readline";
import { createClient, publicLinks, ENDPOINTS, SawyerError } from "./client.mjs";

const client = createClient();
const ALLOW_WRITES = process.env.SAWYER_ALLOW_WRITES === "1";
const PROTOCOL = "2025-06-18";

const obj = (properties = {}, required = []) => ({ type: "object", properties, required, additionalProperties: false });
const query = { type: "object", description: "Query-string parameters, passed through (e.g. page, per_page, start_date).", additionalProperties: true };

const tools = {
    sawyer_links: {
        description: "Public Sawyer links the website uses: storefront, gift cards, embed widget scripts, appointment and party booking pages. Needs no API key.",
        inputSchema: obj(),
        run: () => publicLinks.all(),
    },
    sawyer_status: {
        description: "Whether the Sawyer API key is configured, the API base URL, and the endpoint table in use (placeholders until confirmed against Sawyer's docs).",
        inputSchema: obj(),
        run: () => ({ configured: client.configured, base: client.base, provider: publicLinks.provider, allowWrites: ALLOW_WRITES, endpoints: ENDPOINTS }),
    },
    sawyer_list_activities: {
        description: "List the studio's activities (classes, camps, workshops) on Sawyer.",
        inputSchema: obj({ query }),
        run: (a) => client.listActivities(a.query),
    },
    sawyer_list_schedules: {
        description: "List the studio's schedules on Sawyer.",
        inputSchema: obj({ query }),
        run: (a) => client.listSchedules(a.query),
    },
    sawyer_list_sessions: {
        description: "List sessions (dates, capacity, spots left) for one schedule.",
        inputSchema: obj({ scheduleId: { type: "string" }, query }, ["scheduleId"]),
        run: (a) => client.listSessions(a.scheduleId, a.query),
    },
    sawyer_list_registrations: {
        description: "List registrations / bookings. Contains customer personal data — summarise, don't paste wholesale.",
        inputSchema: obj({ query }),
        run: (a) => client.listRegistrations(a.query),
    },
    sawyer_get_registration: {
        description: "Get one registration by id.",
        inputSchema: obj({ registrationId: { type: "string" } }, ["registrationId"]),
        run: (a) => client.getRegistration(a.registrationId),
    },
    sawyer_list_customers: {
        description: "List customers (families / students). Contains personal data.",
        inputSchema: obj({ query }),
        run: (a) => client.listCustomers(a.query),
    },
    sawyer_request: {
        description: "Raw call to any Sawyer API path, for endpoints not covered above. GET only unless the server runs with SAWYER_ALLOW_WRITES=1.",
        inputSchema: obj({
            method: { type: "string", enum: ["GET", "POST", "PUT", "PATCH", "DELETE"], default: "GET" },
            path: { type: "string", description: "Path under the API base, e.g. /providers/clay-space-llc/schedules" },
            query,
            body: { description: "JSON body for writes." },
        }, ["path"]),
        run: (a) => {
            const method = (a.method || "GET").toUpperCase();
            if (method !== "GET" && !ALLOW_WRITES)
                throw new Error(`${method} refused: the server is read-only. Restart it with SAWYER_ALLOW_WRITES=1 to allow writes.`);
            return client.request(method, a.path, { query: a.query, body: a.body });
        },
    },
};

const send = (msg) => process.stdout.write(JSON.stringify(msg) + "\n");
const reply = (id, result) => send({ jsonrpc: "2.0", id, result });
const fail = (id, code, message) => send({ jsonrpc: "2.0", id, error: { code, message } });

async function handle(msg) {
    const { id, method, params = {} } = msg;
    const isRequest = id !== undefined && id !== null;
    switch (method) {
        case "initialize":
            return reply(id, {
                protocolVersion: params.protocolVersion || PROTOCOL,
                capabilities: { tools: {} },
                serverInfo: { name: "clayspace-sawyer", version: "0.1.0" },
                instructions: "Clay Space's Sawyer account (classes, camps, parties, gift cards). sawyer_links works without a key; the rest need SAWYER_API_KEY. Registration and customer data is personal — summarise it.",
            });
        case "ping":
            return reply(id, {});
        case "tools/list":
            return reply(id, {
                tools: Object.entries(tools).map(([name, t]) => ({ name, description: t.description, inputSchema: t.inputSchema })),
            });
        case "tools/call": {
            const tool = tools[params.name];
            if (!tool) return fail(id, -32602, `Unknown tool: ${params.name}`);
            try {
                const out = await tool.run(params.arguments ?? {});
                return reply(id, { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] });
            } catch (e) {
                const detail = e instanceof SawyerError && e.body ? `\n${JSON.stringify(e.body, null, 2)}` : "";
                return reply(id, { isError: true, content: [{ type: "text", text: `${e.message}${detail}` }] });
            }
        }
        default:
            if (isRequest) return fail(id, -32601, `Method not found: ${method}`);
            // notifications (notifications/initialized, cancelled, …) need no answer
    }
}

createInterface({ input: process.stdin }).on("line", (line) => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch { return fail(null, -32700, "Parse error"); }
    handle(msg).catch((e) => msg.id != null && fail(msg.id, -32603, e.message));
});
