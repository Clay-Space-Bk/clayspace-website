"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAdminSession } from "./useAdminSession";
import { safeNextPath } from "@/lib/safe-next";

/* /admin — where the admin lands after signing in to the pre-launch gate:
   designer mode (the style guide, editable through the design agent) or the
   live site (back to the page they first asked for). */

const INK = "var(--cs-oxblood)";
const MUTED = "var(--cs-oxblood-a60)";

const DesignIcon = () => (
    <svg width="64" height="64" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M32 6C17.6 6 6 17 6 30.5 6 43 16 52 27 52c3.3 0 5-2 5-4.6 0-1.4-.6-2.4-1.3-3.3-.7-.9-1.2-1.8-1.2-3 0-2.6 2.1-4.6 4.8-4.6H40c10 0 18-6.6 18-15.4C58 13.8 46.4 6 32 6Z" />
        <circle cx="18.5" cy="27" r="3.2" fill="currentColor" stroke="none" />
        <circle cx="26" cy="16.5" r="3.2" fill="currentColor" stroke="none" />
        <circle cx="39" cy="15.5" r="3.2" fill="currentColor" stroke="none" />
        <circle cx="47.5" cy="24.5" r="3.2" fill="currentColor" stroke="none" />
    </svg>
);

const SiteIcon = () => (
    <svg width="64" height="64" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="6" y="10" width="52" height="40" rx="2" />
        <path d="M6 20h52" />
        <circle cx="12.5" cy="15" r="1.4" fill="currentColor" stroke="none" />
        <circle cx="17.5" cy="15" r="1.4" fill="currentColor" stroke="none" />
        <path d="M22 56h20M32 50v6" />
        <path d="M24 38l6-8 5 6 3-3 6 5" />
    </svg>
);

function Choice({ href, icon, title, text, dark }: { href: string; icon: React.ReactNode; title: string; text: string; dark?: boolean }) {
    return (
        <Link href={href} className="cs-admin-choice" data-dark={dark ? "true" : undefined}>
            <span className="cs-admin-choice-icon">{icon}</span>
            <span style={{ display: "block", fontSize: "var(--cs-size-3xl)", fontWeight: "var(--cs-weight-bold)", letterSpacing: "-.02em", margin: "26px 0 8px" }}>{title}</span>
            <span style={{ display: "block", fontSize: "var(--cs-size-sm)", lineHeight: 1.45, opacity: 0.86 }}>{text}</span>
            <span aria-hidden style={{ display: "block", marginTop: 22, fontSize: "var(--cs-size-xl)" }}>&rarr;</span>
        </Link>
    );
}

export default function AdminChooser() {
    const [next, setNext] = useState("/");
    const session = useAdminSession();

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing from the URL, an external system
        setNext(safeNextPath(new URLSearchParams(window.location.search).get("next"), window.location.origin, ["/admin-login/"]));
    }, []);

    return (
        <main style={{ minHeight: "100vh", background: "var(--cs-classes-ground)", color: INK, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "56px 24px" }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- matches the sign-in page, which renders before the app */}
            <img src="/assets/img/logo/clayspace-logo.webp" alt="Clay Space" width={110} height={81} style={{ height: "auto", marginBottom: 34 }} />
            <h1 style={{ fontSize: "var(--cs-size-heading)", fontWeight: "var(--cs-weight-bold)", letterSpacing: "-.02em", margin: "0 0 8px", textAlign: "center" }}>Where to?</h1>
            <p style={{ color: MUTED, fontSize: "var(--cs-size-md)", margin: "0 0 36px", textAlign: "center" }}>
                {session ? <>You’re signed in as <strong>{session.username}</strong>.</> : "You’re signed in."}
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 340px))", gap: 22, justifyContent: "center", width: "100%" }}>
                {(!session || session.perms.includes("design")) && <Choice href="/admin/design/" icon={<DesignIcon />} title="Designer mode" dark
                    text="The style guide, live. Ask the design agent to change colours, type and corners, preview them across the site, then export." />}
                <Choice href={next} icon={<SiteIcon />} title="Live site"
                    text="Browse the website as visitors will see it." />
            </div>

            <a href="/admin-logout/" style={{ marginTop: 40, color: MUTED, fontSize: "var(--cs-size-xs)", textDecoration: "underline" }}>Sign out</a>

            <style dangerouslySetInnerHTML={{ __html: CSS }} />
        </main>
    );
}

const CSS = `
body:has(.cs-admin-choice){padding-right:0!important}
.cs-admin-choice{display:block;padding:34px 32px 30px;border-radius:var(--cs-radius-card);background:var(--cs-cream);color:var(--cs-oxblood);
  text-decoration:none;border:1px solid var(--cs-oxblood-a12);box-shadow:0 10px 34px var(--cs-shadow-a10);
  transition:transform .2s ease,box-shadow .2s ease,background .2s ease,color .2s ease}
.cs-admin-choice[data-dark]{background:var(--cs-oxblood);color:var(--cs-cream);border-color:transparent}
.cs-admin-choice:hover{transform:translateY(-3px);box-shadow:0 16px 44px var(--cs-shadow-a16);background:var(--cs-orange);color:#fff}
.cs-admin-choice:focus-visible{outline:3px solid var(--cs-orange);outline-offset:3px}
.cs-admin-choice-icon{display:inline-flex;color:var(--cs-orange);transition:color .2s ease}
.cs-admin-choice:hover .cs-admin-choice-icon{color:#fff}
`;
