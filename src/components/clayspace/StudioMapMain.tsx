"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import ShopModernFooter from "@/layouts/footers/ShopModernFooter";
import ShopModernHeader from "@/layouts/headers/ShopModernHeader";
import CartOffcanvas from "@/components/offcanvas/CartOffcanvas";
import SearchArea from "@/components/search-area/SearchArea";
import StudioMap, { ROOMS, accessLabel, type Access } from "./StudioMap";
import MembersMap, { MEMBER_ROOMS } from "./MembersMap";

/* /studio-map — both halves of the studio, room by room: the first floor
   (from the studio's plan) and the members' studio (schematic). Each map is
   selectable, with the selected room described alongside and every room
   listed underneath (so it works without the map, too). */

const INK = "var(--cs-oxblood)";
const pad = "clamp(24px, 6vw, 80px)";

type RoomInfo = { id: string; name: string; sub?: string; access: Access; desc: string };

/** One floor-plan block: map, the selected room beside it, and every room listed below. */
function MapBlock({ id, kicker, title, intro, rooms, first, tint, renderMap }: {
    id: string; kicker: string; title: string; intro: string; rooms: RoomInfo[]; first: string; tint?: boolean;
    renderMap: (active: string, onSelect: (id: string) => void) => React.ReactNode;
}) {
    const [active, setActive] = useState(first);
    const room = rooms.find((r) => r.id === active)!;
    const top = useRef<HTMLElement>(null);

    return (
        <section id={id} ref={top} style={{ padding: `56px ${pad} 64px`, background: tint ? "var(--cs-classes-ground)" : "transparent", scrollMarginTop: 90 }}>
            <div style={{ fontSize: "var(--cs-size-2xs)", fontWeight: "var(--cs-weight-bold)", letterSpacing: ".12em", textTransform: "uppercase", color: "var(--cs-orange)" }}>{kicker}</div>
            <h2 style={{ fontSize: "var(--cs-size-heading)", letterSpacing: "-.02em", margin: "6px 0 8px" }}>{title}</h2>
            <p style={{ fontSize: "var(--cs-size-base)", lineHeight: 1.6, margin: "0 0 26px", maxWidth: 720, color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)" }}>{intro}</p>

            <div className="cs-map-grid">
                <div style={{ background: "var(--cs-form-fill)", border: "1px solid var(--cs-oxblood-a18)", borderRadius: "var(--cs-radius-card)", padding: "clamp(8px,1.5vw,20px)", overflow: "hidden" }}>
                    {renderMap(active, setActive)}
                </div>

                <aside aria-live="polite" className="cs-map-detail">
                    <div style={{ fontSize: "var(--cs-size-2xs)", fontWeight: "var(--cs-weight-bold)", letterSpacing: ".12em", textTransform: "uppercase", color: "var(--cs-orange)" }}>
                        {accessLabel(room.access)}
                    </div>
                    <h3 style={{ fontSize: "var(--cs-size-heading)", letterSpacing: "-.02em", margin: "8px 0 4px" }}>{room.name}</h3>
                    {room.sub && <div style={{ fontSize: "var(--cs-size-sm)", color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", marginBottom: 12 }}>{room.sub}</div>}
                    <p style={{ fontSize: "var(--cs-size-base)", lineHeight: 1.6, margin: "0 0 18px", color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)" }}>{room.desc}</p>
                    <p style={{ fontSize: "var(--cs-size-xs)", color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", margin: 0 }}>Select any room on the map, or pick from the list below.</p>
                </aside>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 12, marginTop: 28 }}>
                {rooms.map((r) => {
                    const on = r.id === active;
                    return (
                        <button key={r.id} type="button" aria-pressed={on}
                            onClick={() => { setActive(r.id); top.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
                            className="cs-map-room"
                            style={{ textAlign: "left", padding: "16px 18px", background: on ? "var(--cs-orange)" : "var(--cs-peach)", color: on ? "#fff" : INK, border: 0, borderRadius: "var(--cs-radius-interactive)", font: "inherit", cursor: "pointer" }}>
                            <div style={{ fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-base)" }}>{r.name}</div>
                            <div style={{ fontSize: "var(--cs-size-2xs)", opacity: .75, marginTop: 4 }}>{accessLabel(r.access)}</div>
                        </button>
                    );
                })}
            </div>
        </section>
    );
}

const StudioMapMain = () => {
    return (
        <>
            <CartOffcanvas />
            <SearchArea />
            <ShopModernHeader variantClass="shop-white-header" useWhiteLogo />

            <main style={{ background: "var(--cs-cream)", color: INK }}>
                {/* hero */}
                <section style={{ minHeight: "44vh", display: "flex", alignItems: "flex-end",
                    backgroundImage: "linear-gradient(var(--cs-shadow-a30), var(--cs-shadow-a55)), url(/assets/img/clayspace/studio/studio-wheel-room-overhead.jpg)",
                    backgroundSize: "cover", backgroundPosition: "center" }}>
                    <div style={{ padding: `0 ${pad} 56px clamp(24px, 14vw, 140px)` }}>
                        <h1 style={{ color: "#fff", fontSize: "var(--cs-size-display-l)", margin: 0, lineHeight: 1.03, letterSpacing: "-.02em" }}>Studio Map</h1>
                        <p style={{ color: "#fff", opacity: .9, fontSize: "var(--cs-size-lg)", margin: "12px 0 0", maxWidth: 620 }}>
                            Two halves of one studio at 275 Calyer Street: the main floor, and the members&rsquo; studio. Find your class, the kilns, or a coffee.
                        </p>
                        <nav aria-label="Map sections" style={{ display: "flex", gap: 18, marginTop: 18 }}>
                            <a href="#first-floor" style={{ color: "#fff", fontWeight: "var(--cs-weight-bold)" }}>First floor &darr;</a>
                            <a href="#members-studio" style={{ color: "#fff", fontWeight: "var(--cs-weight-bold)" }}>Members&rsquo; studio &darr;</a>
                        </nav>
                    </div>
                </section>

                <MapBlock id="first-floor" kicker="Main floor · open to visitors" title="First floor"
                    intro="Come in through the café on Calyer Street. Classrooms, kids rooms, the communal studio, glaze area and kilns are all on this floor."
                    rooms={ROOMS} first="cafe"
                    renderMap={(active, onSelect) => <StudioMap active={active} onSelect={onSelect} />} />

                <MapBlock id="members-studio" kicker="Members only · 24/7" title="Members&rsquo; studio" tint
                    intro="The other half of the space: members' wheels, semi-private and private work spaces, the slab room and glaze kitchen, with a private entrance open around the clock."
                    rooms={MEMBER_ROOMS} first="m-entrance"
                    renderMap={(active, onSelect) => <MembersMap active={active} onSelect={onSelect} />} />

                <section style={{ padding: `8px ${pad} 72px` }}>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                        <Link href="/membership" className="cs-btn" style={{ padding: "13px 26px", fontWeight: "var(--cs-weight-bold)", textDecoration: "none" }}>Membership</Link>
                        <Link href="/classes" className="cs-btn" style={{ padding: "13px 26px", fontWeight: "var(--cs-weight-bold)", textDecoration: "none" }}>Take a class</Link>
                        <Link href="/contact" style={{ padding: "13px 4px", fontWeight: "var(--cs-weight-bold)", color: INK }}>Ask about renting the Flex Room &rarr;</Link>
                    </div>
                </section>
            </main>

            <style dangerouslySetInnerHTML={{ __html:
                ".cs-map-grid{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:36px;align-items:start}" +
                ".cs-map-detail{position:sticky;top:110px}" +
                "@media(max-width:1100px){.cs-map-grid{grid-template-columns:1fr;gap:22px}.cs-map-detail{position:static}}" +
                ".cs-map-room:hover{outline:2px solid var(--cs-oxblood);outline-offset:-2px}" +
                ".cs-map-grid polygon[role=button]:focus-visible,.cs-map-grid g[role=button]:focus-visible rect{stroke:var(--cs-orange);stroke-width:4}",
            }} />
            <ShopModernFooter />
        </>
    );
};

export default StudioMapMain;
