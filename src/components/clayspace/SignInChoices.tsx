"use client";
import Link from "next/link";
import { portals, sawyerUrl } from "@/lib/integrations";

/* Where each kind of account lives. Shared by the sign-in panel and the
   /login and /register pages — the site has no accounts of its own. */

const INK = "var(--cs-oxblood)";
const LINE = "var(--cs-oxblood-a22)";
const MUTED = "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)";

interface Door { title: string; body: string; href: string; cta: string; external?: boolean }

const doors: Door[] = [
    {
        title: "Students & families",
        body: "Classes, camps, TryNights, private lessons and gift cards are booked through Sawyer. Sign in there to see your bookings, or create an account when you book.",
        href: sawyerUrl.storefront(),
        cta: "Sign in on Sawyer",
        external: true,
    },
    {
        title: "Members",
        body: "Book studio spaces and equipment, and find studio notices.",
        href: portals.member ?? "/member-portal",
        cta: "Member portal",
        external: !!portals.member,
    },
    {
        title: "Outside firing",
        body: "Measure, pay for and submit work for firing.",
        href: portals.firing ?? "/outside-firing-portal",
        cta: "Firing portal",
        external: !!portals.firing,
    },
];

const SignInChoices = ({ onNavigate }: { onNavigate?: () => void }) => (
    <div>
    {doors.map((d) => (
        <div key={d.title} style={{ borderTop: `1px solid ${LINE}`, padding: "20px 0 22px" }}>
            <h3 style={{ margin: "0 0 6px", fontSize: "var(--cs-size-lg)", fontWeight: "var(--cs-weight-bold)" }}>{d.title}</h3>
            <p style={{ margin: "0 0 14px", fontSize: "var(--cs-size-sm)", lineHeight: 1.55, color: MUTED }}>{d.body}</p>
            {d.external ? (
                <a href={d.href} target="_blank" rel="noopener" className="clay-auth-submit" style={btn}>
                    {d.cta} <span aria-hidden="true">&#8599;</span>
                </a>
            ) : (
                <Link href={d.href} onClick={onNavigate} className="clay-auth-submit" style={btn}>
                    {d.cta} <span aria-hidden="true">&rarr;</span>
                </Link>
            )}
        </div>
    ))}
    </div>
);

const btn: React.CSSProperties = {
    display: "inline-flex", alignItems: "center", gap: 8, height: 46, padding: "0 20px",
    background: INK, color: "var(--cs-cream)", textDecoration: "none",
    fontSize: "var(--cs-size-sm)", fontWeight: "var(--cs-weight-bold)", letterSpacing: ".01em",
};

export default SignInChoices;
