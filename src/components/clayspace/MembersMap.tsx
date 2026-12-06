"use client";
import { useState } from "react";
import type { Access } from "./StudioMap";

/* --------------------------------------------------------------------------
   Members' studio — the other half of the space, shown under the first-floor
   map on /studio-map.

   ⚠ SCHEMATIC. What's here comes from the About and Membership copy (24/7
   access by a private entrance, 10 wheels, a Brent slab roller, a
   kitchenette, the glaze kitchen and spray booth, and the semi-private and
   private tiers). WHERE each sits is a placeholder layout until the studio
   supplies a plan for this half. Edit x/y/w/h (viewBox 1000 × 640) to fix it.
   -------------------------------------------------------------------------- */

export interface MemberRoom {
    id: string; name: string; sub?: string; access: Access; desc: string;
    x: number; y: number; w: number; h: number;
}

export const MEMBER_ROOMS: MemberRoom[] = [
    { id: "m-wheels", name: "Member wheels", sub: "10 wheels", access: "Members",
      desc: "Ten wheels kept for members, so you never compete with a class for one.", x: 20, y: 20, w: 330, h: 250 },
    { id: "m-semi", name: "Semi-private work spaces", sub: "Semi-private tier", access: "Members",
      desc: "A work space of your own in a shared room. See Membership for sizes and rates.", x: 360, y: 20, w: 270, h: 250 },
    { id: "m-private", name: "Private work studios", sub: "Private tier", access: "Members",
      desc: "Enclosed studios for members who need a door that closes. See Membership for sizes and rates.", x: 640, y: 20, w: 340, h: 250 },
    { id: "m-entrance", name: "Members' entrance", sub: "24/7 access", access: "Members",
      desc: "The private members' entrance, open around the clock.", x: 20, y: 330, w: 290, h: 250 },
    { id: "m-slab", name: "Slab room", sub: "Brent slab roller", access: "Members",
      desc: "A Brent slab roller for members' handbuilding.", x: 320, y: 330, w: 170, h: 250 },
    { id: "m-glaze-kitchen", name: "Glaze kitchen & spray booth", access: "Members & students",
      desc: "Where glazes are mixed, plus the spray booth — also the only place any approved dry sanding happens.", x: 500, y: 330, w: 170, h: 250 },
    { id: "m-kitchenette", name: "Kitchenette", access: "Members",
      desc: "A members' kitchenette for breaks and long sessions.", x: 680, y: 330, w: 300, h: 250 },
];

const INK = "var(--cs-oxblood)";
const ORANGE = "var(--cs-orange)";
const FILL: Partial<Record<Access, string>> = { Members: "var(--cs-blush)", "Members & students": "var(--cs-peach-deep)" };

export default function MembersMap({ active, onSelect }: { active: string | null; onSelect: (id: string) => void }) {
    const [hover, setHover] = useState<string | null>(null);
    const lit = hover ?? active;

    return (
        <svg viewBox="0 0 1000 640" role="group" aria-label="Members' studio map, schematic. Select a room for details."
            style={{ width: "100%", height: "auto", display: "block", background: "var(--cs-cream)", fontFamily: "inherit" }}>
            <title>Members&rsquo; studio map</title>

            {/* hall */}
            <rect x="20" y="280" width="960" height="40" fill="none" stroke={INK} strokeOpacity=".18" strokeDasharray="6 6" />
            <text x="500" y="305" textAnchor="middle" fontSize="13" fill={INK} opacity=".5" letterSpacing="3">HALL</text>

            {MEMBER_ROOMS.map((z) => {
                const on = z.id === lit;
                return (
                    <g key={z.id} role="button" tabIndex={0} aria-pressed={z.id === active} aria-label={`${z.name} — ${z.access}`}
                        onClick={() => onSelect(z.id)} onMouseEnter={() => setHover(z.id)} onMouseLeave={() => setHover(null)}
                        onFocus={() => setHover(z.id)} onBlur={() => setHover(null)}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(z.id); } }}
                        style={{ cursor: "pointer", outline: "none" }}>
                        <rect x={z.x} y={z.y} width={z.w} height={z.h} fill={on ? ORANGE : FILL[z.access] ?? "var(--cs-peach)"}
                            stroke={INK} strokeWidth={z.id === active ? 3 : 1.5} style={{ transition: "fill .15s ease" }} />
                        <foreignObject x={z.x} y={z.y} width={z.w} height={z.h} style={{ pointerEvents: "none" }}>
                            <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 14, boxSizing: "border-box", color: on ? "#fff" : INK }}>
                                <div style={{ fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-3xl)", lineHeight: 1.15 }}>{z.name}</div>
                                {z.sub && <div style={{ fontSize: "var(--cs-size-sm)", marginTop: 6, opacity: .8 }}>{z.sub}</div>}
                            </div>
                        </foreignObject>
                    </g>
                );
            })}

            <g fill={ORANGE}>
                <path d="M150 600 l15 -18 l15 18 z" />
                <text x="190" y="598" fontSize="15" fontWeight="700">Members&rsquo; entrance · 24/7</text>
            </g>
            <text x="980" y="630" fontSize="12" fill="color-mix(in srgb, var(--cs-oxblood) 62%, transparent)" textAnchor="end">Schematic — layout approximate, not to scale.</text>
        </svg>
    );
}
