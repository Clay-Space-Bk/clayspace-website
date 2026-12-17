"use client";
import Image from "next/image";
import Link from "next/link";
import clayspaceLogo from "../../../../public/assets/img/logo/clayspace-logo.webp";
import { useEffect, useMemo, useRef, useState } from "react";
import StyleGuideSections from "../StyleGuideSections";
import { useAdminSession } from "./useAdminSession";
import { NOTES_MIN, PACKAGE_SOURCE, clone, diff, nextPatch, setToken, toVars, withRelease, type TokenSource } from "@/lib/design/tokens";

/* /admin/design — designer mode.

   The style guide, rendered from a working copy of the token set, with a
   prompt bar at the bottom. The design agent (src/lib/design/agent.ts,
   answered by src/proxy.ts) turns a request into token edits; they apply at
   once as --cs-* overrides on <html>, so the guide restyles, and so does any
   page opened in the preview. Nothing changes for visitors.

   The nav leads with the installed token version. With edits, that button
   opens the release panel: notes are required, then either "Open release PR"
   (POST /admin/design/release/, src/lib/design/release.ts — a PR in
   clayspace-tokens awaiting a second person's approval) or the download of
   tokens.json stamped with the next patch, to open that PR by hand. Either
   way: approve, merge, tag, then `npm run tokens:sync -- <tag>` here.

   Sitemap, README, Features and API & MCP are the repo's markdown, rendered
   at build time by the page (src/app/admin/design/page.tsx). */

export type DocKey = "sitemap" | "readme" | "features" | "api";
type View = DocKey | "guide" | `/${string}`;
const DOC_LABELS: [DocKey | "guide", string][] = [["readme", "README"], ["sitemap", "Sitemap"], ["guide", "Style guide"]];
const DOC_LABELS_AFTER: [DocKey, string][] = [["features", "Features"], ["api", "API & MCP"]];

const STORE = "cs-designer-tokens";
const PAGES = [
    ["/", "Home"], ["/classes/", "Classes"], ["/membership/", "Membership"], ["/shop/", "Shop"],
    ["/cafe/", "Café"], ["/contact/", "Contact"], ["/studio-map/", "Studio map"], ["/membership/apply/", "Membership application"],
] as const;

type Msg = { role: "user" | "assistant"; content: string; changes?: { token: string; from: string; to: string }[]; error?: boolean };

const BASE_VARS = toVars(PACKAGE_SOURCE);

/** Set the overrides that differ from the package on a document; clear the rest. */
function paint(doc: Document | null | undefined, vars: Record<string, string>) {
    const root = doc?.documentElement;
    if (!root) return;
    for (const [k, base] of Object.entries(BASE_VARS)) {
        if (vars[k] !== undefined && vars[k] !== base) root.style.setProperty(k, vars[k]);
        else root.style.removeProperty(k);
    }
}

const shortName = (path: string) => path.split(".").pop();

/* The coding agents the prompt bar can ask. A key typed here lives in React
   state only — never localStorage — so it is gone on reload and no other
   script on this origin can read it back. Blank means the host's own key. */
type Agent = "claude" | "codex";
const AGENTS: [Agent, string, string][] = [
    ["claude", "Claude", "Anthropic API key"],
    ["codex", "Codex", "OpenAI API key"],
];

export default function DesignerMode({ docs, version }: { docs: Record<DocKey, string>; version: string }) {
    const [tokens, setTokens] = useState<TokenSource>(() => clone(PACKAGE_SOURCE));
    const [undo, setUndo] = useState<TokenSource[]>([]);
    const [msgs, setMsgs] = useState<Msg[]>([]);
    const [prompt, setPrompt] = useState("");
    const [busy, setBusy] = useState(false);
    const [open, setOpen] = useState(false);
    const [view, setViewState] = useState<View>("guide");
    const [menu, setMenu] = useState(false);
    const [agent, setAgent] = useState<Agent>("claude");
    const [keys, setKeys] = useState<Record<Agent, string>>({ claude: "", codex: "" });
    const [plus, setPlus] = useState(false);
    const [release, setRelease] = useState(false);
    const [notes, setNotes] = useState("");
    // The release PR request: idle, in flight, opened (url), or refused (error; fallback = use the download).
    const [pr, setPr] = useState<{ busy?: boolean; url?: string; error?: string; fallback?: boolean }>({});
    const frame = useRef<HTMLIFrameElement>(null);
    const log = useRef<HTMLDivElement>(null);
    const loaded = useRef(false);
    // Display only: the release endpoint reads who is asking from the session cookie.
    const session = useAdminSession();

    // The view lives in the hash, so a reload or a shared link opens the same tab.
    const setView = (v: View) => {
        setViewState(v);
        setMenu(false);
        history.replaceState(null, "", `#view=${v}`);
        window.scrollTo({ top: 0 });
    };
    useEffect(() => {
        const read = () => {
            const v = new URLSearchParams(location.hash.slice(1)).get("view");
            if (v && (v === "guide" || v in docs || PAGES.some(([h]) => h === v))) setViewState(v as View);
        };
        read();
        window.addEventListener("hashchange", read);
        return () => window.removeEventListener("hashchange", read);
    }, [docs]);

    const vars = useMemo(() => toVars(tokens), [tokens]);
    const changes = useMemo(() => diff(PACKAGE_SOURCE, tokens), [tokens]);

    // Restore the working copy once, on the client.
    useEffect(() => {
        try {
            const saved = localStorage.getItem(STORE);
            if (saved) setTokens(JSON.parse(saved));
        } catch { /* a corrupt draft just starts fresh */ }
        loaded.current = true;
    }, []);

    useEffect(() => {
        if (loaded.current) localStorage.setItem(STORE, JSON.stringify(tokens));
        paint(document, vars);
        paint(frame.current?.contentDocument, vars);
    }, [tokens, vars]);

    // Leaving designer mode puts the site back to the package's values.
    useEffect(() => () => paint(document, BASE_VARS), []);

    // The preview menu closes on any click outside it, and on Escape.
    useEffect(() => {
        if (!menu) return;
        const outside = (e: PointerEvent) => { if (!(e.target as Element).closest?.(".cs-dm-menu")) setMenu(false); };
        const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
        document.addEventListener("pointerdown", outside);
        document.addEventListener("keydown", esc);
        return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", esc); };
    }, [menu]);

    // Same for the release panel.
    useEffect(() => {
        if (!release) return;
        const outside = (e: PointerEvent) => { if (!(e.target as Element).closest?.(".cs-dm-release, .cs-dm-version")) setRelease(false); };
        const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setRelease(false); };
        document.addEventListener("pointerdown", outside);
        document.addEventListener("keydown", esc);
        return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", esc); };
    }, [release]);

    // Same for the + panel.
    useEffect(() => {
        if (!plus) return;
        const outside = (e: PointerEvent) => { if (!(e.target as Element).closest?.(".cs-dm-plus-wrap")) setPlus(false); };
        const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setPlus(false); };
        document.addEventListener("pointerdown", outside);
        document.addEventListener("keydown", esc);
        return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", esc); };
    }, [plus]);

    useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [msgs, open]);

    const commit = (next: TokenSource) => { setUndo((u) => [...u.slice(-29), tokens]); setTokens(next); };

    async function send(text = prompt) {
        const ask = text.trim();
        if (!ask || busy) return;
        setPrompt("");
        setOpen(true);
        setBusy(true);
        const history = msgs.filter((m) => !m.error).map(({ role, content }) => ({ role, content }));
        setMsgs((m) => [...m, { role: "user", content: ask }]);
        try {
            const res = await fetch("/admin/design/agent/", {
                method: "POST",
                headers: { "content-type": "application/json", ...(keys[agent].trim() ? { "x-agent-key": keys[agent].trim() } : {}) },
                body: JSON.stringify({ prompt: ask, tokens, history, provider: agent }),
            });
            const data = await res.json().catch(() => ({ error: res.status === 401 ? "Your session ended. Sign in again." : "The agent isn't available here." }));
            if (!res.ok || data.error) throw new Error(data.error ?? `The agent failed (${res.status}).`);
            const next = clone(tokens);
            const applied: Msg["changes"] = [];
            for (const c of data.changes as { token: string; value: string }[]) {
                const old = (c.token.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], next) as { value?: string } | undefined)?.value ?? "";
                if (setToken(next, c.token, c.value)) applied.push({ token: c.token, from: old, to: c.value });
            }
            if (applied.length) commit(next);
            setMsgs((m) => [...m, { role: "assistant", content: data.reply || (applied.length ? "Done." : "No changes."), changes: applied }]);
        } catch (e) {
            setMsgs((m) => [...m, { role: "assistant", content: (e as Error).message, error: true }]);
        } finally {
            setBusy(false);
        }
    }

    /* Release policy (README, "Releasing design changes from Admin"): a
       download is a release candidate. It carries the next version and the
       designer's notes, and stays "awaiting approval" until a second person
       approves the PR in clayspace-tokens. No notes, no download. */
    function exportJson() {
        const why = notes.trim();
        if (why.length < NOTES_MIN) return;
        const out = withRelease(PACKAGE_SOURCE, tokens, nextPatch(version), version, why);
        const blob = new Blob([JSON.stringify(out, null, 2) + "\n"], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `tokens-v${out.meta.version}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
        setRelease(false);
    }

    /* The same release candidate as a PR in clayspace-tokens, opened by the
       server with its GITHUB_TOKEN. It never merges: a second person approves.
       Without a token on the host the answer is 503 and the download stays. */
    async function openPr() {
        const why = notes.trim();
        if (why.length < NOTES_MIN || pr.busy) return;
        setPr({ busy: true });
        try {
            const res = await fetch("/admin/design/release/", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ notes: why, tokens, version: nextPatch(version) }),
            });
            const data = await res.json().catch(() => ({ error: res.status === 401 ? "Your session ended. Sign in again." : "Release PRs aren't available here. Use the download." }));
            if (res.ok && data.url) setPr({ url: data.url });
            else setPr({ url: data.url, error: data.error ?? `The release PR failed (${res.status}).`, fallback: res.status === 503 || res.status === 404 });
        } catch {
            setPr({ error: "Couldn't reach the server. Use the download instead.", fallback: true });
        }
    }

    const reset = () => { if (changes.length && confirm(`Discard all ${changes.length} changes and go back to the package's values?`)) commit(clone(PACKAGE_SOURCE)); };
    const back = () => { const prev = undo.at(-1); if (prev) { setUndo((u) => u.slice(0, -1)); setTokens(prev); } };

    const preview = PAGES.find(([h]) => h === view)?.[1];
    // Display only: the proxy and release.ts refuse these on their own.
    const cantRelease = !session ? null
        : !session.named ? "The shared admin login can't open release PRs. Use the download, or sign in with a named account."
        : !session.perms.includes("release") ? `${session.username} doesn't have the release permission. Use the download and hand it to someone who does.`
        : !session.github ? `${session.username} has no GitHub login on record, so a release PR can't be opened. Use the download for now.`
        : null;

    return (
        <div className="cs-dm">
            <nav className="clay-top-nav cs-dm-nav" aria-label="Designer">
                <button type="button" className="clay-top-nav-signin cs-dm-version" onClick={() => setRelease((r) => !r)} disabled={!changes.length} aria-expanded={release}
                    title={changes.length ? `Prepare v${nextPatch(version)} for approval` : `@clayspace/tokens v${version}, as installed`}>
                    v{changes.length ? nextPatch(version) : version}
                    {!!changes.length && <span className="cs-dm-badge" aria-label={`${changes.length} unreleased changes`}>{changes.length}</span>}
                </button>
                <span className="clay-top-nav-sep" aria-hidden="true" />
                {DOC_LABELS.map(([k, label]) => (
                    <button key={k} type="button" className={`clay-top-nav-link${view === k ? " is-active" : ""}`} onClick={() => setView(k)}>{label}</button>
                ))}
                <div className="cs-dm-menu">
                    <button type="button" className={`clay-top-nav-link${preview ? " is-active" : ""}${menu ? " is-open" : ""}`} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
                        {preview ?? "Pages"}
                        <svg className="clay-top-nav-caret" width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" /></svg>
                    </button>
                    {menu && (
                        <ul className="cs-dm-dropdown">
                            {PAGES.map(([href, label]) => (
                                <li key={href}><button type="button" aria-current={view === href} onClick={() => setView(href)}>{label}</button></li>
                            ))}
                        </ul>
                    )}
                </div>
                {DOC_LABELS_AFTER.map(([k, label]) => (
                    <button key={k} type="button" className={`clay-top-nav-link${view === k ? " is-active" : ""}`} onClick={() => setView(k)}>{label}</button>
                ))}
                <span className="clay-top-nav-sep" aria-hidden="true" />
                <button type="button" className="clay-top-nav-icon" onClick={back} disabled={!undo.length} aria-label="Undo" title="Undo">
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 4L3 8l4 4" /><path d="M3 8h9a5 5 0 010 10H9" /></svg>
                </button>
                <button type="button" className="clay-top-nav-icon" onClick={reset} disabled={!changes.length} aria-label="Reset to the package" title="Reset to the package">
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 10a6.5 6.5 0 1 0 2-4.7" /><path d="M3 3v4h4" /></svg>
                </button>
                <Link href="/" className="clay-top-nav-icon" aria-label="Live site" title="Live site">
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7.5" /><path d="M2.5 10h15M10 2.5c2.2 2.3 2.2 12.7 0 15M10 2.5c-2.2 2.3-2.2 12.7 0 15" /></svg>
                </Link>
                {session && <span className="cs-dm-who" title={session.named ? undefined : "The shared admin login"}>Signed in as <strong>{session.username}</strong></span>}
                <a href="/admin-logout/" className="clay-top-nav-icon" aria-label={session ? `Sign out ${session.username}` : "Sign out"} title="Sign out">
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 3H4v14h4" /><path d="M13 6l4 4-4 4M17 10H8" /></svg>
                </a>
            </nav>
            {release && !!changes.length && (
                <div className="cs-dm-release" role="dialog" aria-label={`Release v${nextPatch(version)}`}>
                    <p className="cs-dm-panel-label">Release v{nextPatch(version)} · from v{version}</p>
                    <ul className="cs-dm-release-list">
                        {changes.map((c) => <li key={c.path}><code>{c.path}</code> {c.from} → <strong>{c.to}</strong></li>)}
                    </ul>
                    <label className="cs-dm-panel-label" htmlFor="cs-dm-notes">Change notes — what and why</label>
                    <textarea id="cs-dm-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} maxLength={2000} />
                    <p className="cs-dm-panel-note">
                        Required. Nothing goes live from here: both buttons make a release candidate marked
                        &ldquo;awaiting approval&rdquo; in a PR in clayspace-tokens (the download is for opening it by hand).
                        A second person approves it before it is tagged and synced to the site.
                        {session && <> The PR records that {session.username}{session.github ? <> (GitHub {session.github})</> : null} requested it, and {session.github ? "that login" : "they"} can&rsquo;t approve it.</>}
                    </p>
                    {cantRelease && <p className="cs-dm-panel-note" role="note">{cantRelease}</p>}
                    <div className="cs-dm-release-actions">
                        <button type="button" className="cs-dm-release-go" onClick={openPr} disabled={notes.trim().length < NOTES_MIN || !!pr.busy || !!cantRelease}>
                            {pr.busy ? "Opening PR…" : "Open release PR"}
                        </button>
                        <button type="button" className="cs-dm-release-go cs-dm-release-alt" onClick={exportJson} disabled={notes.trim().length < NOTES_MIN}>
                            Download v{nextPatch(version)}
                        </button>
                    </div>
                    {pr.url && !pr.error && (
                        <p className="cs-dm-release-done" role="status">
                            PR opened for approval: <a href={pr.url} target="_blank" rel="noopener noreferrer">{pr.url.replace(/^https:\/\/github\.com\//, "")}</a>
                        </p>
                    )}
                    {pr.error && (
                        <p className="cs-dm-release-error" role="alert">
                            {pr.error}
                            {pr.url && <> <a href={pr.url} target="_blank" rel="noopener noreferrer">Open it</a>.</>}
                            {pr.fallback && " The download still works."}
                        </p>
                    )}
                </div>
            )}
            <Link href="/admin/" className="cs-dm-logo" aria-label="Back to admin">
                <Image width={84} src={clayspaceLogo} alt="" priority />
            </Link>

            {view === "guide" ? (
                <div className="cs-dm-body">
                    <StyleGuideSections src={tokens} intro={<Intro changes={changes} version={version} />} plain />
                </div>
            ) : view in docs ? (
                <article className="cs-dm-body cs-dm-doc" dangerouslySetInnerHTML={{ __html: docs[view as DocKey] }}
                    onClick={(e) => {
                        const v = (e.target as Element).closest("a[data-view]")?.getAttribute("data-view");
                        if (v) { e.preventDefault(); setView(v as DocKey); }
                    }} />
            ) : (
                <iframe ref={frame} key={view} src={view as string} title="Page preview" className="cs-dm-frame" onLoad={() => paint(frame.current?.contentDocument, vars)} />
            )}

            <section className="cs-dm-prompt">
                {open && (msgs.length > 0 || busy) && (
                    <div className="cs-dm-log" ref={log} aria-live="polite">
                        <button type="button" className="cs-dm-close" onClick={() => setOpen(false)} aria-label="Hide conversation">
                            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
                        </button>
                        {msgs.map((m, i) => (
                            <div key={i} className="cs-dm-msg" data-role={m.role} data-error={m.error ? "true" : undefined}>
                                <p>{m.content}</p>
                                {!!m.changes?.length && (
                                    <ul>{m.changes.map((c) => <li key={c.token}><code>{shortName(c.token)}</code> {c.from} → <strong>{c.to}</strong></li>)}</ul>
                                )}
                            </div>
                        ))}
                        {busy && <div className="cs-dm-msg" data-role="assistant"><span className="cs-dm-dots" aria-label="Working"><i /><i /><i /></span></div>}
                    </div>
                )}
                <form className="cs-dm-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
                    <div className="cs-dm-plus-wrap">
                        <button type="button" className={`cs-dm-plus${plus ? " is-open" : ""}`} onClick={() => setPlus((p) => !p)} aria-expanded={plus}
                            aria-label={`Agent settings — ${AGENTS.find(([a]) => a === agent)![1]}`} title={`Agent: ${AGENTS.find(([a]) => a === agent)![1]}`}>
                            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v11M2.5 8h11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                            <i className="cs-dm-plus-dot" data-agent={agent} aria-hidden="true" />
                        </button>
                        {plus && (
                            <div className="cs-dm-panel" role="dialog" aria-label="Coding agent">
                                <p className="cs-dm-panel-label">Coding agent</p>
                                <div className="cs-dm-seg" role="radiogroup" aria-label="Coding agent">
                                    {AGENTS.map(([a, label]) => (
                                        <button key={a} type="button" role="radio" aria-checked={agent === a} className={agent === a ? "is-on" : ""} onClick={() => setAgent(a)}>
                                            {label}{keys[a] && <i className="cs-dm-keyed" aria-label="key set" />}
                                        </button>
                                    ))}
                                </div>
                                <label className="cs-dm-panel-label" htmlFor="cs-dm-key">{AGENTS.find(([a]) => a === agent)![2]}</label>
                                <div className="cs-dm-key">
                                    <input id="cs-dm-key" type="password" autoComplete="off" spellCheck={false} value={keys[agent]}
                                        onChange={(e) => setKeys((k) => ({ ...k, [agent]: e.target.value }))} />
                                    {keys[agent] && <button type="button" onClick={() => setKeys((k) => ({ ...k, [agent]: "" }))}>Clear</button>}
                                </div>
                                <p className="cs-dm-panel-note">Kept for this tab only and sent with each request. Leave blank to use the host&rsquo;s key.</p>
                            </div>
                        )}
                    </div>
                    <textarea
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                        onFocus={() => setOpen(true)}
                        rows={1}
                        maxLength={2000}
                        aria-label="Ask the design agent"
                    />
                    <button type="submit" className="cs-dm-send" disabled={busy || !prompt.trim()} aria-label="Send">
                        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" stroke="currentColor" strokeWidth="1.9" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </button>
                </form>
            </section>

            <style dangerouslySetInnerHTML={{ __html: CSS }} />
        </div>
    );
}

function Intro({ changes, version }: { changes: { path: string; from: string; to: string }[]; version: string }) {
    return (
        <section style={{ padding: "150px 48px 8px clamp(24px, 14vw, 140px)" }}>
            <div style={{ maxWidth: 1080 }}>
                <p style={{ color: "var(--cs-orange)", fontSize: "var(--cs-size-2xs)", fontWeight: "var(--cs-weight-bold)", letterSpacing: "var(--cs-track-label)", textTransform: "uppercase", margin: "0 0 10px" }}>Style guide · v{version}</p>
                <h1 style={{ fontSize: "var(--cs-size-display-l)", fontWeight: "var(--cs-weight-bold)", letterSpacing: "-.02em", color: "var(--cs-oxblood)", margin: 0 }}>Clay Space tokens</h1>
                {!!changes.length && (
                    <p style={{ color: "var(--cs-oxblood-a60)", fontSize: "var(--cs-size-sm)", margin: "14px 0 0" }}>
                        {changes.length} unreleased change{changes.length > 1 ? "s" : ""}, to release as v{nextPatch(version)} once approved: {changes.map((c) => c.path.split(".").pop()).join(", ")}.
                    </p>
                )}
            </div>
        </section>
    );
}

const EGGSHELL = "color-mix(in srgb, var(--cs-cream) 45%, #fff)";

const CSS = `
.cs-dm{min-height:100vh;background:${EGGSHELL};color:var(--cs-oxblood)}
body:has(.cs-dm){background:${EGGSHELL};padding-right:0!important}
/* lines up with the page copy, which starts at the same clamp() */
.cs-dm-nav{left:clamp(24px, 14vw, 140px);max-width:calc(100vw - clamp(24px, 14vw, 140px) - 130px);flex-wrap:wrap}
/* tighter spacing until the bar has room, like the home menu's compact range */
@media (min-width:900px) and (max-width:1199px){.cs-dm-nav{flex-wrap:nowrap}.cs-dm-nav .clay-top-nav-link{padding:11px 8px;font-size:var(--cs-size-xs)}
  .cs-dm-nav .clay-top-nav-signin{padding:11px 10px;font-size:var(--cs-size-xs)}.cs-dm-nav .clay-top-nav-icon{width:32px}.cs-dm-nav .clay-top-nav-sep{margin:0 3px}}
/* headings in designer mode are regular weight, inline styles included */
.cs-dm :is(h1,h2,h3,h4,h5,h6){font-weight:var(--cs-weight-regular)!important}
.cs-dm-nav .clay-top-nav-link,.cs-dm-nav .clay-top-nav-icon{text-decoration:none;color:var(--cs-oxblood)}
.cs-dm-version{position:relative;letter-spacing:.04em;text-transform:none}
.cs-dm-badge{position:absolute;top:-7px;right:-7px;min-width:18px;height:18px;padding:0 5px;display:grid;place-items:center;
  background:var(--cs-oxblood);color:#fff;font-size:var(--cs-size-3xs);letter-spacing:0;border-radius:9px}
.cs-dm-nav .clay-top-nav-link.is-active{color:var(--cs-orange)}
.cs-dm-who{padding:0 6px 0 10px;font-size:var(--cs-size-xs);color:var(--cs-oxblood-a60);white-space:nowrap}
.cs-dm-who strong{color:var(--cs-oxblood);font-weight:var(--cs-weight-medium)}
.cs-dm-nav button:not(.cs-dm-version):disabled{opacity:.38;cursor:default;background:transparent}
.cs-dm-nav .clay-top-nav-signin:disabled{background:var(--cs-orange);opacity:1;cursor:default}
.cs-dm-menu{position:relative}
.cs-dm-dropdown{position:absolute;top:calc(100% + 10px);left:-4px;min-width:230px;margin:0;padding:6px;list-style:none;background:var(--cs-cream);
  box-shadow:0 18px 44px var(--cs-shadow-a16);z-index:998}
.cs-dm-dropdown button{display:block;width:100%;text-align:left;padding:10px 12px;border:0;background:none;font:inherit;
  font-size:var(--cs-size-sm);color:var(--cs-oxblood);cursor:pointer;border-radius:var(--cs-radius-interactive)}
.cs-dm-dropdown button:hover,.cs-dm-dropdown button[aria-current="true"]{background:var(--cs-oxblood-a12)}
.cs-dm-logo{position:fixed;top:18px;right:24px;z-index:1001;line-height:0;filter:drop-shadow(0 4px 14px var(--cs-shadow-a30))}
.cs-dm-body{padding-bottom:180px}
.cs-dm-doc{display:block;max-width:900px;padding:140px 48px 200px clamp(24px, 14vw, 140px);font-size:var(--cs-size-md);line-height:1.6;color:var(--cs-oxblood)}
.cs-dm-doc :is(h1,h2,h3,h4){color:var(--cs-oxblood);letter-spacing:-.02em;line-height:1.15;margin:1.8em 0 .5em}
.cs-dm-doc h1{font-size:var(--cs-size-display-s);margin-top:0}
.cs-dm-doc h2{font-size:var(--cs-size-3xl)}
.cs-dm-doc h3{font-size:var(--cs-size-xl)}
.cs-dm-doc :is(p,li,td,th){color:var(--cs-oxblood);font-size:inherit;line-height:inherit}
.cs-dm-doc p,.cs-dm-doc ul,.cs-dm-doc ol{margin:0 0 1em}
.cs-dm-doc a{color:var(--cs-orange);text-decoration:underline;text-underline-offset:2px}
.cs-dm-doc hr{border:0;border-top:1px solid var(--cs-oxblood-a18);margin:2em 0}
.cs-dm-doc code{font-family:ui-monospace,Menlo,monospace;font-size:var(--cs-size-sm);background:var(--cs-oxblood-a12);padding:1px 5px}
.cs-dm-doc pre{background:var(--cs-oxblood);color:var(--cs-cream);padding:16px 18px;overflow-x:auto;border-radius:var(--cs-radius-card);font-size:var(--cs-size-xs)}
.cs-dm-doc pre code{background:none;padding:0;color:inherit}
.cs-dm-doc blockquote{margin:0 0 1em;padding:10px 16px;border-left:3px solid var(--cs-orange);background:var(--cs-oxblood-a12)}
.cs-dm-doc table{width:100%;border-collapse:collapse;margin:0 0 1.4em;font-size:var(--cs-size-sm);display:block;overflow-x:auto}
.cs-dm-doc :is(th,td){text-align:left;padding:8px 10px;border-bottom:1px solid var(--cs-oxblood-a18);vertical-align:top}
.cs-dm-doc th{font-weight:var(--cs-weight-bold)}
.cs-dm-frame{display:block;width:100%;height:100vh;border:0;background:var(--cs-cream)}

.cs-dm-prompt{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:1002;width:min(720px,calc(100vw - 32px));
  display:flex;flex-direction:column;gap:10px}
.cs-dm-log{position:relative;max-height:min(44vh,400px);overflow-y:auto;padding:18px 48px 14px 20px;display:flex;flex-direction:column;gap:10px;
  background:color-mix(in srgb, #fff 82%, transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
  border-radius:24px;box-shadow:0 12px 40px var(--cs-shadow-a16)}
.cs-dm-close{position:absolute;top:12px;right:12px;width:26px;height:26px;border:0;border-radius:50%;
  display:grid;place-items:center;background:var(--cs-oxblood-a12);color:var(--cs-oxblood);cursor:pointer;flex:none}
.cs-dm-msg{max-width:86%;font-size:var(--cs-size-sm);line-height:1.5}
.cs-dm-msg p{margin:0;color:inherit;font-size:inherit;line-height:inherit}
.cs-dm-msg[data-role="user"]{align-self:flex-end;background:var(--cs-oxblood-a12);padding:9px 15px;border-radius:20px}
.cs-dm-msg[data-role="assistant"]{align-self:flex-start;padding:4px 2px}
.cs-dm-msg[data-error]{color:var(--cs-bad)}
.cs-dm-msg ul{margin:6px 0 0;padding:0;list-style:none;font-size:var(--cs-size-xs);color:var(--cs-oxblood-a60)}
.cs-dm-msg code{font-family:ui-monospace,Menlo,monospace;color:var(--cs-orange)}
.cs-dm-dots{display:inline-flex;gap:5px;padding:8px 2px}
.cs-dm-dots i{width:7px;height:7px;border-radius:50%;background:var(--cs-oxblood-a45);animation:cs-dm-bounce 1.1s ease-in-out infinite}
.cs-dm-dots i:nth-child(2){animation-delay:.15s}.cs-dm-dots i:nth-child(3){animation-delay:.3s}
@keyframes cs-dm-bounce{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-4px);opacity:1}}
.cs-dm-input{display:flex;align-items:flex-end;gap:10px;padding:10px 10px 10px 8px;background:#fff;border-radius:30px;
  box-shadow:0 10px 34px var(--cs-shadow-a16),0 0 0 1px var(--cs-oxblood-a12);transition:box-shadow .2s ease}
.cs-dm-input:focus-within{box-shadow:0 12px 40px var(--cs-shadow-a16),0 0 0 1px var(--cs-oxblood-a28)}
.cs-dm-input textarea{flex:1;resize:none;height:24px;min-height:24px;box-shadow:none;border-radius:0;max-height:180px;margin:8px 0;padding:0;border:0;outline:none;background:transparent;
  font:inherit;font-size:var(--cs-size-base);line-height:1.5;color:var(--cs-oxblood);field-sizing:content}
.cs-dm-send{flex:none;width:40px;height:40px;border:0;border-radius:50%;display:grid;place-items:center;cursor:pointer;
  background:var(--cs-oxblood);color:#fff;transition:background .2s ease,opacity .2s ease}
.cs-dm-send:not(:disabled):hover{background:var(--cs-orange)}
.cs-dm-send:disabled{opacity:.22;cursor:default}
.cs-dm-release{position:fixed;z-index:1003;top:84px;left:clamp(24px, 14vw, 140px);width:min(440px,calc(100vw - 24px));max-height:calc(100vh - 200px);overflow:auto;
  padding:20px;background:#fff;border-radius:var(--cs-radius-card);box-shadow:0 12px 40px var(--cs-shadow-a16),0 0 0 1px var(--cs-oxblood-a12);color:var(--cs-oxblood)}
.cs-dm-release-list{margin:0 0 16px;padding:0;list-style:none;font-size:var(--cs-size-xs);line-height:1.6}
.cs-dm-release-list code{font-size:inherit;color:var(--cs-oxblood-a60)}
.cs-dm-release textarea{display:block;width:100%;min-height:96px;padding:10px 12px;border:1px solid var(--cs-oxblood-a18);border-radius:0;resize:vertical;
  background:var(--cs-form-fill);color:var(--cs-oxblood);font:inherit;box-shadow:none}
.cs-dm-release textarea:focus{outline:none;border-color:var(--cs-oxblood)}
.cs-dm-release-go{margin-top:14px;width:100%;padding:12px 16px;border:0;border-radius:0;background:var(--cs-orange);color:#fff;font:inherit;cursor:pointer}
.cs-dm-release-go:disabled{opacity:.35;cursor:default}
.cs-dm-release-actions{display:flex;gap:8px}
.cs-dm-release-actions .cs-dm-release-go{flex:1}
.cs-dm-release-alt{background:transparent;color:var(--cs-oxblood);box-shadow:inset 0 0 0 1px var(--cs-oxblood-a28)}
.cs-dm-release-done,.cs-dm-release-error{margin:12px 0 0;font-size:var(--cs-size-xs);line-height:1.45;overflow-wrap:anywhere}
.cs-dm-release-done a,.cs-dm-release-error a{color:var(--cs-orange);text-decoration:underline}
.cs-dm-release-error{color:var(--cs-bad)}
.cs-dm-plus-wrap{position:relative;flex:none;align-self:flex-end}
.cs-dm-plus{position:relative;width:40px;height:40px;border:0;border-radius:50%;display:grid;place-items:center;cursor:pointer;
  background:transparent;color:var(--cs-oxblood);transition:background .15s}
.cs-dm-plus:hover,.cs-dm-plus.is-open{background:var(--cs-oxblood-a12)}
.cs-dm-plus.is-open svg{transform:rotate(45deg)}
.cs-dm-plus svg{transition:transform .15s}
.cs-dm-plus-dot{position:absolute;right:7px;bottom:7px;width:7px;height:7px;border-radius:50%;background:var(--cs-orange);box-shadow:0 0 0 2px #fff}
.cs-dm-plus-dot[data-agent=codex]{background:var(--cs-oxblood)}
.cs-dm-panel{position:absolute;left:-10px;bottom:calc(100% + 18px);width:min(320px,calc(100vw - 32px));padding:18px;background:#fff;
  border-radius:var(--cs-radius-card);box-shadow:0 12px 40px var(--cs-shadow-a16),0 0 0 1px var(--cs-oxblood-a12);color:var(--cs-oxblood);text-align:left}
.cs-dm-panel-label{display:block;margin:0 0 8px;font-size:var(--cs-size-xs);font-weight:var(--cs-weight-medium);letter-spacing:.04em;text-transform:uppercase;color:var(--cs-oxblood-a60)}
.cs-dm-seg{display:grid;grid-template-columns:1fr 1fr;padding:3px;margin:0 0 16px;background:var(--cs-oxblood-a12);border-radius:999px}
.cs-dm-seg button{position:relative;border:0;border-radius:999px;padding:8px 10px;background:transparent;color:var(--cs-oxblood);font:inherit;cursor:pointer}
.cs-dm-seg button.is-on{background:#fff;box-shadow:0 1px 4px var(--cs-shadow-a16)}
.cs-dm-keyed{display:inline-block;width:6px;height:6px;margin-left:6px;vertical-align:middle;border-radius:50%;background:var(--cs-ok)}
.cs-dm-key{display:flex;gap:6px}
.cs-dm-key input{flex:1;min-width:0;height:38px;padding:0 12px;border:1px solid var(--cs-oxblood-a18);border-radius:0;background:var(--cs-form-fill);color:var(--cs-oxblood);font:inherit}
.cs-dm-key input:focus{outline:none;border-color:var(--cs-oxblood)}
.cs-dm-key button{flex:none;border:1px solid var(--cs-oxblood-a18);border-radius:0;background:transparent;padding:0 12px;color:var(--cs-oxblood);font:inherit;font-size:var(--cs-size-xs);cursor:pointer}
.cs-dm-panel-note{margin:10px 0 0;font-size:var(--cs-size-xs);line-height:1.45;color:var(--cs-oxblood-a60)}
@media (max-width:899px){.cs-dm-nav{left:12px;top:12px;max-width:calc(100vw - 112px);flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;backdrop-filter:none;-webkit-backdrop-filter:none;background:var(--cs-cream)}.cs-dm-nav::-webkit-scrollbar{display:none}.cs-dm-dropdown{position:fixed;top:64px;left:12px}.cs-dm-release{top:64px;left:12px}.cs-dm-logo{top:10px;right:12px}.cs-dm-logo img{width:72px;height:auto}}
`;
