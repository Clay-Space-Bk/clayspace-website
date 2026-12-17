"use client";
import ShopModernFooter from "@/layouts/footers/ShopModernFooter";
import ShopModernHeader from "@/layouts/headers/ShopModernHeader";
import CartOffcanvas from "@/components/offcanvas/CartOffcanvas";
import SearchArea from "@/components/search-area/SearchArea";
import Link from "next/link";
import type { TeamRow } from "@/lib/content";
import { TeamBio, TeamPhoto } from "./TeamExtras";
import type { ReactNode } from "react";
import type { SectionKey } from "@/lib/content/sections";
import Sections from "./Sections";
import { slotText, type PageCopy } from "@/lib/content/slot-text";

const wrap: React.CSSProperties = { maxWidth: 940, margin: 0, padding: 0 };
const kicker: React.CSSProperties = { color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)", letterSpacing: ".12em", textTransform: "uppercase", fontSize: "var(--cs-size-3xs)" };
const h2: React.CSSProperties = { fontSize: "var(--cs-size-heading)", letterSpacing: "-.02em", margin: ".3rem 0 1rem" };
const p: React.CSSProperties = { color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", fontSize: "var(--cs-size-base)", lineHeight: 1.65, margin: "0 0 14px" };
const sec = (bg = "var(--cs-cream)"): React.CSSProperties => ({ padding: "72px 48px 72px clamp(24px, 14vw, 140px)", background: bg, scrollMarginTop: 90 });

const values = [
    ["Creativity as a right", "Creativity is a right, not a privilege. We provide supportive conditions for creativity to awaken and be expressed by as many people as possible."],
    ["Community at the center", "By creating a collaborative atmosphere, members build relationships, exchange ideas, and expand knowledge — individual practice thrives in community."],
    ["A culture of sharing", "A non-competitive environment provides unlimited learning. We welcome all skill levels, knowing one member's success is another's inspiration."],
    ["Mindfulness & respect", "Communicating with empathy and kindness goes a long way. Inclusion and respect are a defining part of our identity."],
    ["Our role in the collective", "As a ceramic arts center, we support expression through clay — a medium that is molded and transformed, as we are within community."],
    ["Furthering our mission", "We're committed to a BIPOC initiative and residency supporting artists bound by a historical lack of access and resources."],
];

// `team` (the admin group) comes from the page: the published snapshot, or
// the built-in list in src/lib/content/builtin/team.ts.

const amenityPhotos = [
    ["/assets/img/clayspace/studio/studio-glaze-wall.jpg", "Shelves of glazed test tiles along the glaze room wall"],
    ["/assets/img/clayspace/studio/studio-glaze-tiles.jpg", "Rows of glaze test tiles in every colour, from black to cream"],
    ["/assets/img/clayspace/studio/studio-wedging-station.jpg", "Wedging table with a pegboard of tools and a scale"],
    ["/assets/img/clayspace/studio/studio-wheel-room-overhead.jpg", "Two potters throwing on wheels beside shelves of greenware"],
];

const kilns = [
    ["“EZ” (L&L) · 7 cu ft", "$280 bisque / $320 glaze"],
    ["“Art” & “Genie” (Cone Art) · 10 cu ft", "$460 bisque / $500 glaze"],
    ["“Freddie” Front Loader", "$920 bisque / $1000 glaze"],
];

const faqs = [
    "What is Clay Space?", "Where is Clay Space located?", "Can I do a walk-in visit or lesson?",
    "How do I pick up my pieces?", "Do I need experience to join membership?", "How long is the membership waitlist?",
    "What clay bodies & glazes are available?", "Are the studio glazes food safe?", "How do firings work?",
    "Do you offer firing to non-members?", "Is finished pottery available for sale?", "Is Clay Space accessible?",
    "Can I bring a guest or my dog?", "How can I join the team?",
];

// `sections`: snapshot order (sections.ts); `copy`: published page copy for
// /about (slots.ts). Each is absent when the snapshot changes nothing.
const AboutMain = ({ team, sections, copy }: { team: TeamRow[]; sections?: SectionKey<"/about">[]; copy?: PageCopy }) => {
    const t = slotText(copy);
    // Keyed by the catalog in src/lib/content/sections.ts ("/about"); rendered
    // in snapshot order by <Sections>. The hero (the page's <h1>) is locked.
    const blocks: Record<SectionKey<"/about">, ReactNode> = {
        // hero
        hero: (
            <section style={{ minHeight: "62vh", display: "flex", alignItems: "flex-end",
                backgroundImage: "linear-gradient(var(--cs-shadow-a30), var(--cs-shadow-a55)), url(/assets/img/clayspace/studio/studio-wheel-room.jpg)",
                backgroundSize: "cover", backgroundPosition: "center" }}>
                <div style={{ ...wrap, padding: "0 48px 70px clamp(24px, 14vw, 140px)" }}>
                    <h1 style={{ color: "#fff", fontSize: "var(--cs-size-display-xl)", margin: 0, lineHeight: 1.02, letterSpacing: "-.02em" }}>
                        {t("hero.title", "About Clay Space")}
                    </h1>
                </div>
            </section>
        ),
        // Our Story
        story: (
            <section id="story" style={sec()}>
                <div style={wrap}>
                    <h2 style={h2}>{t("story.heading", "Our seeds take root")}</h2>
                    <p style={p}>{t("story.body", "Originally named Clay Space 1205 in GMDC’s Manhattan Avenue building, Clay Space planted its first communal clay studio in 2006. More than fifteen years later, a new location opened with a teaching component — keeping the same shared community values inside a reimagined industrial space.")}</p>
                    <p style={p}>Today we&rsquo;re home in the former Leviton Manufacturing Company, now the Greenpoint Industrial Center, alongside a vibrant community of makers at 275 Calyer Street. With classes for adults and kids, Clay Space is a flourishing, supportive community of ceramic makers.</p>
                    <p style={{ ...p, fontStyle: "italic", color: "var(--cs-oxblood)" }}><b>Our mission</b> is to cultivate a sharing culture that uplifts and nurtures clay artists and makers at every level of growth — envisioning a world where clay-making is valued, elevated, and accessible to everyone.</p>
                </div>
            </section>
        ),
        // Values
        values: (
            <section style={sec("var(--cs-classes-ground)")}>
                <div style={wrap}>
                    <h2 style={h2}>Our Values</h2>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 22, marginTop: 10 }}>
                        {values.map(([t, d]) => (
                            <div key={t}>
                                <h4 style={{ fontSize: "var(--cs-size-lg)", margin: "0 0 5px", letterSpacing: "-.01em" }}>{t}</h4>
                                <p style={{ ...p, fontSize: "var(--cs-size-sm)", margin: 0 }}>{d}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>
        ),
        // Team
        team: (
            <section id="team" style={sec()}>
                <div style={wrap}>
                    <h2 style={h2}>A team effort</h2>
                    <p style={p}>Serving and nurturing a clay community takes many hands. We celebrate everyone who moves hundreds of pieces through each process and answers a million questions daily — with warmth and a smile.</p>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 2, marginTop: 12 }}>
                        {team.map(([n, pr, role, extra]) => (
                            <div key={n} style={{ padding: "12px 0", borderBottom: "1px solid var(--cs-oxblood-a18)" }}>
                                <TeamPhoto extra={extra} />
                                <b style={{ fontSize: "var(--cs-size-base)" }}>{n}</b> <span style={{ color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", fontSize: "var(--cs-size-2xs)" }}>{pr}</span>
                                <div style={{ color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", fontSize: "var(--cs-size-xs)" }}>{role}</div>
                                <TeamBio extra={extra} />
                            </div>
                        ))}
                    </div>
                    <p style={{ ...p, fontSize: "var(--cs-size-sm)", color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", marginTop: 16 }}>Plus a deep bench of instructors, studio techs, and support staff who keep the kilns firing and the community thriving. <Link href="/team" style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)" }}>Meet the full team &rarr;</Link></p>
                </div>
            </section>
        ),
        // Amenities
        amenities: (
            <section id="amenities" style={sec("var(--cs-classes-ground)")}>
                <div style={wrap}>
                    <h2 style={h2}>Amenities &amp; Perks</h2>
                    <p style={p}>A fully equipped ceramic center filled with natural light — no basement vibes. Glaze application room with 30+ house-made glazes, a glaze kitchen and spray booth, a full clay &amp; tool shop, MERV-13 HVAC, and <b>six kilns</b> ranging 1.4&ndash;16 cu ft.</p>
                    <p style={{ ...p, fontSize: "var(--cs-size-md)" }}><b>For students:</b> a 12-wheel throwing classroom, handbuilding classroom, Northstar extruder &amp; slab roller, and weekly bench time. <b>For members:</b> a dedicated 24/7 work area with 10 wheels, Brent slab roller, private entrance, kitchenette, class discounts, and event inclusion.</p>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 14, marginTop: 26 }}>
                        {amenityPhotos.map(([src, alt]) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={src} src={src} alt={alt} loading="lazy"
                                style={{ width: "100%", aspectRatio: "4 / 5", objectFit: "cover", borderRadius: "var(--cs-radius-card)", display: "block" }} />
                        ))}
                    </div>
                </div>
            </section>
        ),
        // Studio map callout — the map has its own page
        "studio-map": (
            <section id="studio-map" style={sec()}>
                <div style={wrap}>
                    <Link href="/studio-map" className="cs-map-callout" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", alignItems: "center", gap: 24, padding: "28px 32px", background: "var(--cs-oxblood)", color: "var(--cs-cream)", borderRadius: "var(--cs-radius-card)", textDecoration: "none" }}>
                        <span>
                            <span style={{ display: "block", fontSize: "var(--cs-size-2xs)", fontWeight: "var(--cs-weight-bold)", letterSpacing: ".12em", textTransform: "uppercase", color: "var(--cs-orange)" }}>Both halves of the studio</span>
                            <span style={{ display: "block", fontSize: "var(--cs-size-heading)", fontWeight: "var(--cs-weight-bold)", letterSpacing: "-.02em", margin: "6px 0 6px" }}>Explore the Studio Map</span>
                            <span style={{ display: "block", fontSize: "var(--cs-size-base)", opacity: .85 }}>The main floor and the members’ studio, room by room — find your way before you arrive.</span>
                        </span>
                        <span aria-hidden style={{ fontSize: "var(--cs-size-4xl)", lineHeight: 1 }}>&rarr;</span>
                    </Link>
                </div>
            </section>
        ),
        // Services
        services: (
            <section id="services" style={sec()}>
                <div style={wrap}>
                    <h2 style={h2}>Services</h2>
                    <p style={p}>Not a current member or student? We offer <b>outside firings</b> at 8&cent; per cubic inch per firing (3-week turnaround; rush available), plus <b>kiln rentals</b> and member <b>commissions</b>.</p>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 16, marginTop: 12 }}>
                        {kilns.map(([n, price]) => (
                            <div key={n} style={{ border: "1px solid var(--cs-oxblood-a18)", borderRadius: "var(--cs-radius-card)", padding: "16px 18px", background: "var(--cs-form-fill)" }}>
                                <div style={{ fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-md)" }}>{n}</div>
                                <div style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-xs)", marginTop: 4 }}>{price}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>
        ),
        // Centered in Equity
        equity: (
            <section id="equity" style={{ ...sec(), background: "var(--cs-oxblood)" }}>
                <div style={wrap}>
                    <h2 style={{ ...h2, color: "#fff" }}>Our residency program</h2>
                    <p style={{ ...p, color: "rgba(255,255,255,.82)" }}>To fulfill our mission more intentionally, Clay Space is building a BIPOC initiative to support ceramic artists bound to a historical lack of access and resources. Our Residency Program addresses financial and racial disparity in the ceramic arts — creating opportunities for intersectionality and equity by giving artists the time and space to develop, create, and share their work with the wider community.</p>
                    <p style={{ ...p, color: "var(--cs-apricot)", fontWeight: "var(--cs-weight-bold)", margin: 0 }}>Launched January 2024.</p>
                </div>
            </section>
        ),
        // FAQ
        faq: (
            <section id="faq" style={sec("var(--cs-classes-ground)")}>
                <div style={wrap}>
                    <h2 style={h2}>Frequently Asked Questions</h2>
                    <div style={{ columns: 2, columnGap: 30 }}>
                        {faqs.map((q) => (
                            <div key={q} style={{ breakInside: "avoid", padding: "9px 0", borderBottom: "1px solid var(--cs-oxblood-a18)", color: "var(--cs-oxblood)", fontSize: "var(--cs-size-sm)", fontWeight: "var(--cs-weight-medium)" }}>{q}</div>
                        ))}
                    </div>
                    <p style={{ ...p, marginTop: 22 }}><Link href="/contact" style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)" }}>Contact us &rarr;</Link> for anything not answered here.</p>
                </div>
            </section>
        ),
    };

    return (
        <>
            <CartOffcanvas />
            <SearchArea />
            <ShopModernHeader variantClass="shop-white-header" useWhiteLogo />

            <main>
                <Sections page="/about" sections={blocks} order={sections} />
            </main>

            <ShopModernFooter />
        </>
    );
};

export default AboutMain;
