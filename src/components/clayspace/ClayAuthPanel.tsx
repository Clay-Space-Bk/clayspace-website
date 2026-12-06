"use client";
import { useEffect } from "react";
import Link from "next/link";
import SignInChoices from "./SignInChoices";

/* --------------------------------------------------------------------------
   Sign in, as a slide-out panel rather than its own page.

   This site has no accounts of its own — every account lives with the system
   that runs it. Students and families book and pay on Sawyer, so their
   account is there; members and outside-firing customers have their own
   portals. The panel sends each person to the right one instead of showing a
   password form that couldn't sign anyone in.

   Shares geometry with ClayNavRail and the cart drawer — same width, easing
   and backdrop. Square corners throughout.
   -------------------------------------------------------------------------- */

interface Props {
    open: boolean;
    onClose: () => void;
}

// CSS custom properties, not hex, so a palette change reaches them.
const INK = "var(--cs-oxblood)";
const LINE = "var(--cs-oxblood-a22)";
const MUTED = "var(--cs-oxblood-a58)";

const ClayAuthPanel: React.FC<Props> = ({ open, onClose }) => {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [onClose]);

    return (
        <>
            <div
                onClick={onClose}
                style={{
                    position: "fixed", inset: 0, background: "var(--cs-shadow-a45)", zIndex: 1000,
                    opacity: open ? 1 : 0, visibility: open ? "visible" : "hidden",
                    transition: "opacity .3s ease, visibility .3s ease",
                }}
            />

            <aside
                className="clay-auth-panel"
                aria-hidden={!open}
                aria-label="Sign in"
                style={{
                    position: "fixed", top: 0, right: open ? 0 : "-100vw", height: "100%",
                    background: "var(--cs-cream)", zIndex: 1001, color: INK,
                    boxShadow: "-16px 0 50px var(--cs-shadow-a30)",
                    transition: "right .42s cubic-bezier(.2,.7,.2,1)",
                    display: "flex", flexDirection: "column",
                }}
            >
                {/* header bar */}
                <div style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    padding: "22px 36px", borderBottom: `1px solid ${LINE}`, flex: "none",
                }}>
                    <span style={{ fontSize: "var(--cs-size-2xs)", fontWeight: "var(--cs-weight-bold)", letterSpacing: ".14em", textTransform: "uppercase" }}>
                        Clay Space
                    </span>
                    <button onClick={onClose} aria-label="Close" className="clay-auth-close" style={{
                        width: 34, height: 34, border: `1px solid ${LINE}`, background: "transparent",
                        color: INK, cursor: "pointer", fontSize: "var(--cs-size-base)", lineHeight: 1,
                    }}>✕</button>
                </div>

                <div style={{ flex: 1, overflowY: "auto", padding: "34px 36px 40px" }}>
                    <h2 style={{ margin: "0 0 6px", fontSize: "var(--cs-size-3xl)", fontWeight: "var(--cs-weight-bold)", letterSpacing: "-.01em" }}>
                        Sign in
                    </h2>
                    <p style={{ margin: "0 0 26px", fontSize: "var(--cs-size-sm)", color: MUTED }}>
                        Where&rsquo;s your account? Pick the one that fits.
                    </p>

                    <SignInChoices onNavigate={onClose} />

                    <p style={{ margin: "10px 0 0", fontSize: "var(--cs-size-xs)", color: MUTED }}>
                        Can&rsquo;t get in? <Link href="/contact" onClick={onClose} className="clay-auth-link" style={{ color: INK, fontWeight: "var(--cs-weight-bold)" }}>Contact the studio</Link>.
                    </p>
                </div>
            </aside>

            <style dangerouslySetInnerHTML={{
                __html:
                    ".clay-auth-panel{width:min(100vw,460px);box-sizing:border-box}" +
                    ".clay-auth-panel *{border-radius:var(--cs-radius-interactive) !important}" +
                    ".clay-auth-close:hover{background:" + INK + " !important;color:var(--cs-cream) !important}" +
                    ".clay-auth-submit:hover{background:var(--cs-orange) !important}" +
                    ".clay-auth-link:hover{color:var(--cs-orange) !important}" +
                    "@media(max-width:600px){.clay-auth-panel{width:100% !important}}",
            }} />
        </>
    );
};

export default ClayAuthPanel;
