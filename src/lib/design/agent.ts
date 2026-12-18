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

   Two providers, chosen per request from designer mode's + menu:
     claude  Claude Opus 5.5 through the Anthropic SDK.
     codex   OpenAI through the Responses API; model from OPENAI_MODEL.
   Each uses the key the designer entered for this session (sent in the
   x-agent-key header, used for that one call, never stored here), or else
   the host's ANTHROPIC_API_KEY / OPENAI_API_KEY. Never NEXT_PUBLIC_.

   The proxy passes the signed-in admin's username (from the verified session
   cookie). It is used for one log line per request — who, which provider,
   whose key, how many edits — and nothing else. Prompts and keys are never
   logged.
   -------------------------------------------------------------------------- */

const MODEL = "claude-opus-5-5";
// OpenAI renames its Codex-tuned models often; set OPENAI_MODEL to the current one.
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-5.3-codex";

type Provider = "claude" | "codex";
const LABEL: Record<Provider, string> = { claude: "Claude", codex: "Codex" };
const ENV: Record<Provider, string> = { claude: "ANTHROPIC_API_KEY", codex: "OPENAI_API_KEY" };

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

export async function designAgent(req: Request, requestedBy: string | null = null): Promise<Response> {
    let prompt: string, tokens: TokenSource, history: Turn[], provider: Provider;
    try {
        const body = await req.json();
        prompt = String(body.prompt ?? "").trim();
        tokens = body.tokens;
        history = Array.isArray(body.history) ? body.history : [];
        provider = body.provider === "codex" ? "codex" : "claude";
        if (!prompt || prompt.length > 2000 || !tokens?.color || !tokens?.font) throw new Error();
    } catch {
        return json({ error: "Bad request." }, 400);
    }

    // A key typed into designer mode wins over the host's; it is used for this call only.
    const typed = (req.headers.get("x-agent-key") ?? "").trim();
    if (typed && (typed.length > 400 || /\s/.test(typed))) return json({ error: "That API key doesn't look right." }, 400);
    const key = typed || process.env[ENV[provider]] || "";
    if (!key) {
        return json({ error: `${LABEL[provider]} has no API key. Add one with + in the prompt bar, or set ${ENV[provider]} in the host's environment variables.` }, 503);
    }

    const list = leaves(tokens).map(([path, t]) => `${path} = ${t.value}${t.use ? `  (${t.use})` : ""}`).join("\n");
    const turns: Turn[] = history
        .slice(-10)
        .filter((t) => (t.role === "user" || t.role === "assistant") && typeof t.content === "string")
        .map((t) => ({ role: t.role, content: t.content.slice(0, 2000) }));
    // Both APIs want the conversation to open with the designer.
    while (turns.length && turns[0].role !== "user") turns.shift();
    const request = `Current tokens:\n${list}\n\nRequest: ${prompt}`;

    const answer = provider === "codex" ? await askCodex(key, turns, request) : await askClaude(key, turns, request);
    const who = `[design-agent] user=${requestedBy ?? "unknown"} provider=${provider} key=${typed ? "typed" : "host"}`;
    if (answer instanceof Response) {
        console.info(`${who} status=${answer.status}`);
        return answer;
    }

    let out: AgentResult;
    try {
        out = JSON.parse(answer);
    } catch {
        return json({ error: "The agent's answer couldn't be read. Try again." }, 502);
    }

    // Only real tokens and stylesheet-safe values get through.
    const known = new Set(leaves(tokens).map(([p]) => p));
    const changes = (out.changes ?? []).filter((c) => known.has(c.token) && typeof c.value === "string" && safeValue(c.value));
    console.info(`${who} status=200 changes=${changes.length}`);
    return json({ reply: String(out.reply ?? ""), changes, dropped: (out.changes?.length ?? 0) - changes.length, provider });
}

/** Claude Opus 5.5, structured output, server-side fallback if it declines. Returns the JSON text. */
async function askClaude(apiKey: string, turns: Turn[], request: string): Promise<string | Response> {
    const client = new Anthropic({ apiKey });
    let res: Anthropic.Beta.BetaMessage;
    try {
        res = await client.beta.messages.create({
            model: MODEL,
            max_tokens: 16000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            system: SYSTEM,
            output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
            messages: [...turns, { role: "user", content: request }],
        });
    } catch (e) {
        if (e instanceof Anthropic.RateLimitError) return json({ error: "Claude is busy. Try again in a minute." }, 429);
        if (e instanceof Anthropic.AuthenticationError) return json({ error: "Claude rejected the API key." }, 502);
        if (e instanceof Anthropic.APIError) return json({ error: `Claude failed (${e.status}).` }, 502);
        return json({ error: "Couldn't reach Claude." }, 502);
    }
    if (res.stop_reason === "refusal") return json({ reply: "Claude declined that request.", changes: [] });
    if (res.stop_reason === "max_tokens") return json({ error: "The answer was cut off. Try a smaller request." }, 502);
    return res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
}

/** OpenAI's Responses API with a strict JSON schema. Returns the JSON text. */
async function askCodex(apiKey: string, turns: Turn[], request: string): Promise<string | Response> {
    let res: globalThis.Response;
    try {
        res = await fetch("https://api.openai.com/v1/responses", {
            method: "POST",
            headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
            body: JSON.stringify({
                model: OPENAI_MODEL,
                instructions: SYSTEM,
                input: [...turns, { role: "user", content: request }],
                text: { format: { type: "json_schema", name: "token_edits", schema: SCHEMA, strict: true } },
            }),
        });
    } catch {
        return json({ error: "Couldn't reach Codex." }, 502);
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) {
        if (res.status === 401) return json({ error: "Codex rejected the API key." }, 502);
        if (res.status === 429) return json({ error: "Codex is busy or out of quota. Try again later." }, 429);
        const msg = typeof data?.error?.message === "string" ? data.error.message.slice(0, 200) : "";
        return json({ error: `Codex failed (${res.status})${msg ? `: ${msg}` : ""}. The model is ${OPENAI_MODEL}; set OPENAI_MODEL to change it.` }, 502);
    }
    type Part = { type: string; text?: string; refusal?: string };
    const parts: Part[] = (data?.output ?? []).flatMap((o: { type: string; content?: Part[] }) => (o.type === "message" ? o.content ?? [] : []));
    if (parts.some((p) => p.type === "refusal")) return json({ reply: "Codex declined that request.", changes: [] });
    return parts.filter((p) => p.type === "output_text").map((p) => p.text ?? "").join("");
}
