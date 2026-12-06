import Anthropic from "@anthropic-ai/sdk";
import { leaves, safeValue, type TokenSource } from "./tokens";

/* --------------------------------------------------------------------------
   Designer mode's agent. Server side only: imported by src/proxy.ts, which
   answers POST /admin/design/agent/ for a signed-in admin. It never runs in
   the static export.

   One request in, one structured answer out: the agent reads the working
   token set and the designer's prompt and returns token edits. It changes
   nothing itself. The browser applies the edits as a preview, and the
   designer exports tokens.json when they're happy with it.

   Needs ANTHROPIC_API_KEY in the host's environment (never NEXT_PUBLIC_).
   -------------------------------------------------------------------------- */

const MODEL = "claude-opus-5-5";

const SYSTEM = `You are the design-system assistant for Clay Space, a ceramic center in Greenpoint, Brooklyn. A designer is editing the website's design tokens in a live preview and asks you for changes in plain words.

You edit tokens only: colours, status colours, the type scale, font weights, letter-spacing and corner radii. You cannot change layout, copy, images or components. If a request needs those, say so briefly and make no change.

Brand rules to keep unless the designer explicitly overrides one:
- The typeface is Apfel Grotezk, cut in weights 400, 500 and 700 only. A weight token must be one of those.
- Orange is the primary brand colour; oxblood is ink and dark grounds; cream is the page ground.
- Cards have rounded corners; interactive elements (buttons, inputs, chips) are square.
- Keep text readable: body text on its ground should meet WCAG AA contrast (4.5:1).

How to answer:
- Return every token you change as {token, value}, where token is a path from the list you are given (for example color.primary.orange or font.size-base) and value is a valid CSS value of the same kind as the current one: a 6-digit hex for colours that are hex now, rem or clamp() for sizes, a number for weights, px or 0 for radii.
- Change only what the request needs. A colour change carries through to its transparencies automatically.
- Keep reply to one to three short sentences: what you changed and anything the designer should check. If nothing needed changing, say why.`;

const SCHEMA = {
    type: "object",
    properties: {
        reply: { type: "string" },
        changes: {
            type: "array",
            items: {
                type: "object",
                properties: { token: { type: "string" }, value: { type: "string" } },
                required: ["token", "value"],
                additionalProperties: false,
            },
        },
    },
    required: ["reply", "changes"],
    additionalProperties: false,
} as const;

type Turn = { role: "user" | "assistant"; content: string };
export type AgentResult = { reply: string; changes: { token: string; value: string }[] };

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export async function designAgent(req: Request): Promise<Response> {
    if (!process.env.ANTHROPIC_API_KEY) {
        return json({ error: "The design agent isn't configured on this deployment. Set ANTHROPIC_API_KEY in the host's environment variables." }, 503);
    }

    let prompt: string, tokens: TokenSource, history: Turn[];
    try {
        const body = await req.json();
        prompt = String(body.prompt ?? "").trim();
        tokens = body.tokens;
        history = Array.isArray(body.history) ? body.history : [];
        if (!prompt || prompt.length > 2000 || !tokens?.color || !tokens?.font) throw new Error();
    } catch {
        return json({ error: "Bad request." }, 400);
    }

    const list = leaves(tokens).map(([path, t]) => `${path} = ${t.value}${t.use ? `  (${t.use})` : ""}`).join("\n");
    const turns: Anthropic.Beta.BetaMessageParam[] = history
        .slice(-10)
        .filter((t) => (t.role === "user" || t.role === "assistant") && typeof t.content === "string")
        .map((t) => ({ role: t.role, content: t.content.slice(0, 2000) }));
    // The API wants the conversation to open with the designer and alternate.
    while (turns.length && turns[0].role !== "user") turns.shift();

    const client = new Anthropic();
    let res: Anthropic.Beta.BetaMessage;
    try {
        res = await client.beta.messages.create({
            model: MODEL,
            max_tokens: 16000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            system: SYSTEM,
            output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
            messages: [...turns, { role: "user", content: `Current tokens:\n${list}\n\nRequest: ${prompt}` }],
        });
    } catch (e) {
        if (e instanceof Anthropic.RateLimitError) return json({ error: "The agent is busy. Try again in a minute." }, 429);
        if (e instanceof Anthropic.AuthenticationError) return json({ error: "ANTHROPIC_API_KEY was rejected. Check the key in the host's settings." }, 502);
        if (e instanceof Anthropic.APIError) return json({ error: `The agent failed (${e.status}).` }, 502);
        return json({ error: "Couldn't reach the agent." }, 502);
    }

    if (res.stop_reason === "refusal") return json({ reply: "The agent declined that request.", changes: [] });
    if (res.stop_reason === "max_tokens") return json({ error: "The agent's answer was cut off. Try a smaller request." }, 502);

    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    let out: AgentResult;
    try {
        out = JSON.parse(text);
    } catch {
        return json({ error: "The agent's answer couldn't be read. Try again." }, 502);
    }

    // Only real tokens and stylesheet-safe values get through.
    const known = new Set(leaves(tokens).map(([p]) => p));
    const changes = (out.changes ?? []).filter((c) => known.has(c.token) && typeof c.value === "string" && safeValue(c.value));
    return json({ reply: String(out.reply ?? ""), changes, dropped: (out.changes?.length ?? 0) - changes.length });
}
