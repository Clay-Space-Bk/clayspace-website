"use client";
import { useEffect, useState } from "react";

/* /admin-login — the pre-launch gate's sign-in page. Same panel as /login:
   cream panel on the classes ground, square fields, oxblood submit that
   turns orange. The form posts to src/proxy.ts, which checks the admin
   credentials — a named account from ADMIN_USERS, or the shared login before
   those are set — and sets the session cookie. */

const INK = "var(--cs-oxblood)";
const MUTED = "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)";
const LINE = "var(--cs-oxblood-a22)";

const label: React.CSSProperties = { display: "block", fontSize: "var(--cs-size-xs)", fontWeight: "var(--cs-weight-bold)", color: INK, marginBottom: 7 };
const field: React.CSSProperties = {
    width: "100%", height: 50, padding: "0 14px", border: `1px solid ${LINE}`, borderRadius: "var(--cs-radius-interactive)",
    background: "var(--cs-form-fill)", color: INK, fontFamily: "inherit", fontSize: "var(--cs-size-base)", outline: "none", boxSizing: "border-box",
};

const MESSAGES: Record<string, string> = {
    "1": "That username and password don’t match. Try again.",
    setup: "Admin sign-in isn’t configured on this deployment, or its settings are invalid. Check ADMIN_USERS and ADMIN_SESSION_SECRET (or, before named accounts, ADMIN_PASSWORD) in the host’s environment variables.",
};

export default function AdminGate() {
    const [error, setError] = useState<string | null>(null);
    const [next, setNext] = useState("/");
    const [show, setShow] = useState(false);

    // Read the query on the client: the page is prerendered, so it can't at build time.
    useEffect(() => {
        const q = new URLSearchParams(window.location.search);
        const e = q.get("error");
        // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing from the URL, an external system
        setError(e ? MESSAGES[e] ?? MESSAGES["1"] : null);
        setNext(q.get("next") || "/");
    }, []);

    return (
        <main style={{ minHeight: "100vh", background: "var(--cs-classes-ground)", display: "flex", justifyContent: "flex-end" }}>
            <div className="cs-admin-panel" style={{
                minHeight: "100vh", background: "var(--cs-cream)", color: INK,
                boxShadow: "-18px 0 60px var(--cs-shadow-a16)", padding: "56px 40px 60px",
                display: "flex", flexDirection: "column",
            }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- the gate renders before the app; keep it dependency-free */}
                <img src="/assets/img/logo/clayspace-logo.webp" alt="Clay Space" width={120} height={88} style={{ display: "block", marginBottom: 56, height: "auto" }} />

                <h1 className="cs-visually-hidden">Admin sign in</h1>

                <form method="post" action="/admin-login/">
                    <input type="hidden" name="next" value={next} />
                    <div style={{ marginBottom: 18 }}>
                        <label style={label} htmlFor="cs-admin-user">Username</label>
                        <input id="cs-admin-user" name="username" style={field} type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
                    </div>
                    <div style={{ marginBottom: 22 }}>
                        <label style={label} htmlFor="cs-admin-pass">Password</label>
                        <div style={{ position: "relative" }}>
                            <input id="cs-admin-pass" name="password" style={{ ...field, paddingRight: 64 }} type={show ? "text" : "password"} autoComplete="current-password" required autoFocus />
                            <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}
                                style={{ position: "absolute", right: 0, top: 0, height: 50, padding: "0 14px", background: "none", border: 0, cursor: "pointer", color: MUTED, fontFamily: "inherit", fontSize: "var(--cs-size-2xs)", fontWeight: "var(--cs-weight-bold)" }}>
                                {show ? "Hide" : "Show"}
                            </button>
                        </div>
                    </div>

                    {error && <p role="alert" style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-sm)", margin: "0 0 18px" }}>{error}</p>}

                    <button type="submit" className="cs-admin-submit" style={{
                        width: "100%", height: 52, border: 0, borderRadius: "var(--cs-radius-interactive)", cursor: "pointer",
                        background: INK, color: "var(--cs-cream)", fontFamily: "inherit", fontSize: "var(--cs-size-base)", fontWeight: "var(--cs-weight-bold)",
                    }}>
                        Sign in
                    </button>
                </form>
            </div>
            <style dangerouslySetInnerHTML={{
                __html:
                    ".cs-admin-panel{width:min(94vw,480px);box-sizing:border-box}" +
                    ".cs-visually-hidden{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}" +
                    ".cs-admin-submit:hover{background:var(--cs-orange) !important}" +
                    ".cs-admin-panel input:focus{border-color:var(--cs-oxblood) !important}" +
                    "@media(max-width:600px){.cs-admin-panel{width:100% !important;padding:40px 24px 48px !important}}",
            }} />
        </main>
    );
}
