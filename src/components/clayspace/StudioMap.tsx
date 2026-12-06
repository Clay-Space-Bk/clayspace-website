"use client";
import { useState } from "react";

/* --------------------------------------------------------------------------
   Studio map — first floor, from the studio's own plan
   ("Clay Space First Floor Map.svg", Dec 2026). Geometry is copied from that
   file as-is (viewBox 1480 × 700); only colours and type follow the brand.
   The plan itself says: layout is approximate and not to scale.

   Rooms are selectable (click, hover, keyboard); `active` / `onSelect` let a
   page drive the selection from a room list as well.
   -------------------------------------------------------------------------- */

export type Access = "Everyone" | "Students" | "Members" | "Members & students" | "Kids & families";

export interface Room {
    id: string;
    name: string;
    sub?: string;
    access: Access;
    desc: string;
    points: string;
    /** Label position and lines, from the plan. */
    label: { x: number; y: number; lines: string[]; big?: boolean; subY?: number };
    feature?: boolean;
}

export const ROOMS: Room[] = [
    { id: "cafe", name: "Café & Shop", sub: "Bar · Reception · Gallery wall", access: "Everyone", feature: true,
      desc: "Start here. The main entrance on Calyer Street opens into the café bar and reception, where you check in, buy clay and tools, and see member work on the gallery wall.",
      points: "154,461 154,341 257,341 257,268 402,268 402,461", label: { x: 278, y: 360, lines: ["Café & Shop"], big: true, subY: 376 } },
    { id: "wheel-1", name: "Wheel Classroom 1", access: "Students",
      desc: "Wheel-throwing classes, TryNights and student bench time.",
      points: "154,565 154,462 399,462 399,608 225,608 225,565", label: { x: 276, y: 531, lines: ["Wheel", "Classroom 1"] } },
    { id: "wheel-2", name: "Wheel Classroom 2", access: "Students",
      desc: "A second wheel classroom for classes and student bench time.",
      points: "399,608 399,441 504,441 504,608", label: { x: 452, y: 520, lines: ["Wheel", "Classroom 2"] } },
    { id: "handbuilding", name: "Hand-Building Classroom", sub: "Classroom", access: "Students",
      desc: "Handbuilding classes, with a Northstar extruder and slab roller.",
      points: "504,608 504,441 759,441 759,608", label: { x: 632, y: 520, lines: ["Hand-Building"], subY: 536 } },
    { id: "kids-1", name: "Kids Room 1", sub: "Kids & lessons", access: "Kids & families",
      desc: "Kids classes, camps, Clay Dates, private lessons and parties.",
      points: "307,226 307,101 414,101 414,226", label: { x: 360, y: 160, lines: ["Kids Room 1"], subY: 176 } },
    { id: "kids-2", name: "Kids Room 2", sub: "Kids & lessons", access: "Kids & families",
      desc: "Kids classes, camps, Clay Dates, private lessons and parties.",
      points: "414,226 414,101 519,101 519,226", label: { x: 466, y: 160, lines: ["Kids Room 2"], subY: 176 } },
    { id: "communal", name: "Communal Studio", sub: "Open studio for members", access: "Members", feature: true,
      desc: "The heart of the studio: shared work tables and wheels for members, open around the clock.",
      points: "399,441 399,226 857,226 857,433 759,433 759,441", label: { x: 579, y: 330, lines: ["Communal Studio"], big: true, subY: 346 } },
    { id: "glaze", name: "Glaze Area", access: "Members & students",
      desc: "30+ house-made glazes for members and students.",
      points: "759,433 759,226 857,226 857,433", label: { x: 808, y: 334, lines: ["Glaze Area"] } },
    { id: "kiln", name: "Kiln Room", access: "Members & students",
      desc: "Six kilns from 1.4 to 16 cu ft. Studio techs load and fire them.",
      points: "759,608 759,433 857,433 857,608", label: { x: 808, y: 526, lines: ["Kiln Room"] } },
    { id: "restrooms", name: "Restrooms", access: "Everyone",
      desc: "Restrooms for everyone in the building.",
      points: "519,226 519,101 644,101 644,226", label: { x: 582, y: 168, lines: ["Restrooms"] } },
    { id: "hc-wc", name: "Accessible WC", sub: "Accessible", access: "Everyone",
      desc: "An accessible single-user restroom.",
      points: "737,222 737,172 807,172 807,222", label: { x: 772, y: 193, lines: ["WC"], subY: 209 } },
    { id: "lounge", name: "Lounge", sub: "Co-working", access: "Members",
      desc: "A quiet room for a break, a laptop, or co-working between sessions.",
      points: "857,608 857,478 947,478 947,608", label: { x: 902, y: 539, lines: ["Lounge"], subY: 555 } },
    { id: "annex", name: "Annex Studio", access: "Members",
      desc: "Work-annex studios for members running a ceramics practice or small business, close to the Annex Entrance.",
      points: "972,608 972,271 1204,271 1204,608", label: { x: 1088, y: 444, lines: ["Annex Studio"], big: true } },
    { id: "flex", name: "Flex Room", sub: "Events · Rentals · Programs", access: "Everyone",
      desc: "Events, private rentals and special programs. Ask us about booking it.",
      points: "972,271 972,101 1219,101 1219,271", label: { x: 1096, y: 182, lines: ["Flex Room"], subY: 198 } },
];

// Back of house — drawn, not selectable.
const STAFF = [
    "154,341 154,173 257,173 257,341",
    "154,173 154,101 307,101 307,173",
    "257,268 257,173 307,173 307,226 320,226 320,268",
    "154,608 154,565 225,565 225,608",
    "644,226 644,101 807,101 807,172 737,172 737,222 807,222 807,226",
    "807,226 807,101 972,101 972,221 947,221 947,226",
    "857,478 857,226 947,226 947,478",
    "1204,608 1204,101 1307,101 1307,283 1417,616 1204,608",
];

const INK = "var(--cs-oxblood)";
const MUTED = "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)";
const ORANGE = "var(--cs-orange)";
const ROOM = "var(--cs-peach)";
const FEATURE = "var(--cs-peach-deep)";
const STAFF_FILL = "var(--cs-classes-ground)";

export const accessLabel = (a: Access) =>
    a === "Everyone" ? "Open to everyone" : a === "Kids & families" ? "Kids & families" : `${a}`;

export default function StudioMap({ active, onSelect }: { active: string | null; onSelect: (id: string) => void }) {
    const [hover, setHover] = useState<string | null>(null);
    const lit = hover ?? active;

    return (
        <svg viewBox="0 20 1475 670" role="group" aria-label="Clay Space first floor map. Select a room for details."
            style={{ width: "100%", height: "auto", display: "block", fontFamily: "inherit" }}>
            <title>Clay Space first floor map</title>

            {/* key */}
            <rect x="1110" y="32" width="18" height="14" fill={ROOM} stroke={INK} strokeWidth="1.5" />
            <text x="1136" y="44" fontSize="13" fill={INK}>Open to visitors &amp; members</text>
            <rect x="1110" y="54" width="18" height="14" fill={STAFF_FILL} stroke={INK} strokeWidth="1.5" />
            <text x="1136" y="66" fontSize="13" fill={INK}>Staff only</text>

            {/* hallways */}
            <polygon points="947,608 947,221 972,221 972,608" fill="var(--cs-form-fill)" />
            <polygon points="320,268 320,226 402,226 402,268" fill="var(--cs-form-fill)" stroke={INK} strokeWidth="1.5" />
            {STAFF.map((p) => <polygon key={p} points={p} fill={STAFF_FILL} stroke={INK} strokeWidth="1.5" />)}

            {ROOMS.map((r) => {
                const on = r.id === lit;
                return (
                    <polygon key={r.id} points={r.points}
                        role="button" tabIndex={0} aria-pressed={r.id === active} aria-label={`${r.name} — ${accessLabel(r.access)}`}
                        fill={on ? ORANGE : r.feature ? FEATURE : ROOM}
                        stroke={INK} strokeWidth={r.id === active ? 3 : 1.5}
                        style={{ cursor: "pointer", transition: "fill .15s ease", outline: "none" }}
                        onClick={() => onSelect(r.id)}
                        onMouseEnter={() => setHover(r.id)} onMouseLeave={() => setHover(null)}
                        onFocus={() => setHover(r.id)} onBlur={() => setHover(null)}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(r.id); } }}>
                        <title>{r.name}</title>
                    </polygon>
                );
            })}

            {/* glaze area divider + outline */}
            <line x1="759" y1="433" x2="759" y2="226" stroke={INK} strokeWidth="1.5" strokeDasharray="5 5" />
            <polygon points="152,611 152,98 1310,98 1310,283 1420,616" fill="none" stroke={INK} strokeWidth="4" strokeLinejoin="round" />

            {/* labels */}
            <g pointerEvents="none" textAnchor="middle">
                {ROOMS.map((r) => {
                    const on = r.id === lit;
                    const size = r.label.big ? 20 : 15;
                    return (
                        <g key={r.id} fill={on ? "#fff" : INK}>
                            {r.label.lines.map((ln, i) => (
                                <text key={i} x={r.label.x} y={r.label.y + i * 18} fontSize={size} fontWeight="700">{ln}</text>
                            ))}
                            {r.sub && r.label.subY && (
                                <text x={r.label.x} y={r.label.subY} fontSize="11.5" fill={on ? "#fff" : MUTED}>{r.sub}</text>
                            )}
                        </g>
                    );
                })}
                <text x="960" y="418" fontSize="11.5" fill={MUTED} letterSpacing="2" transform="rotate(-90 960 414)">HALLWAY</text>
            </g>

            {/* street + entrances */}
            <text x="118" y="354" fontSize="13" fill={MUTED} letterSpacing="3" fontWeight="700" textAnchor="middle" transform="rotate(-90 118 354)">CALYER STREET</text>
            <line x1="136" y1="98" x2="136" y2="611" stroke="var(--cs-oxblood-a18)" strokeWidth="2" strokeDasharray="6 6" />
            <g fill={ORANGE}>
                <polygon points="150,401 136,392 136,410" />
                <text x="100" y="435" fontSize="13" fontWeight="700" textAnchor="end">Main Entrance</text>
                <text x="100" y="449" fontSize="11.5" textAnchor="end">Café &amp; Shop</text>
                <polygon points="907,613 898,627 916,627" />
                <text x="907" y="645" fontSize="13" fontWeight="700" textAnchor="middle">Annex Entrance</text>
                <text x="907" y="659" fontSize="11.5" textAnchor="middle">Members · Events</text>
            </g>
            <text x="1456" y="684" fontSize="11.5" fill={MUTED} textAnchor="end">Layout is approximate and not to scale.</text>
        </svg>
    );
}
