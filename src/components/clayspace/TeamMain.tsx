"use client";
import ShopModernFooter from "@/layouts/footers/ShopModernFooter";
import ShopModernHeader from "@/layouts/headers/ShopModernHeader";
import CartOffcanvas from "@/components/offcanvas/CartOffcanvas";
import SearchArea from "@/components/search-area/SearchArea";
import type { TeamGroup } from "@/lib/content";
import { TeamBio, TeamPhoto } from "./TeamExtras";
import { slotText, type PageCopy } from "@/lib/content/slot-text";

// The groups come from the page: the published snapshot's team, or the
// built-in list in src/lib/content/builtin/team.ts.

const wrap: React.CSSProperties = { maxWidth: 1080, margin: 0, padding: 0 };

// `copy`: published page copy for /team (slots.ts); absent when none.
const TeamMain = ({ groups, copy }: { groups: TeamGroup[]; copy?: PageCopy }) => {
    const t = slotText(copy);
    return (
        <>
            <CartOffcanvas />
            <SearchArea />
            <ShopModernHeader variantClass="shop-white-header" useWhiteLogo />

            <main style={{ background: "var(--cs-cream)" }}>
                <section style={{ minHeight: "50vh", display: "flex", alignItems: "flex-end",
                    backgroundImage: "linear-gradient(var(--cs-shadow-a30), var(--cs-shadow-a55)), url(/assets/img/clayspace/about/about-1.jpg)",
                    backgroundSize: "cover", backgroundPosition: "center" }}>
                    <div style={{ ...wrap, padding: "0 48px 58px clamp(24px, 14vw, 140px)" }}>
                        <h1 style={{ color: "#fff", fontSize: "var(--cs-size-display-l)", margin: 0, lineHeight: 1.03, letterSpacing: "-.02em" }}>{t("hero.title", "Meet the Team")}</h1>
                    </div>
                </section>

                <section style={{ padding: "64px 48px 20px clamp(24px, 14vw, 140px)" }}>
                    <div style={{ maxWidth: 820, margin: 0 }}>
                        <p style={{ fontSize: "var(--cs-size-xl)", lineHeight: 1.6, color: "var(--cs-oxblood)", margin: 0 }}>
                            {t("lede", "Serving and nurturing a clay community is a team effort. We celebrate everyone who juggles delicate work, moves hundreds of ceramic pieces through each process, and answers a million questions daily — with warmth and a smile.")}
                        </p>
                    </div>
                </section>

                {groups.map((g, gi) => (
                    <section key={gi} style={{ padding: "34px 48px 34px clamp(24px, 14vw, 140px)", background: gi % 2 ? "var(--cs-classes-ground)" : "transparent" }}>
                        <div style={wrap}>
                            <h2 style={{ fontSize: "var(--cs-size-3xl)", letterSpacing: "-.01em", margin: "0 0 18px" }}>{g.title}</h2>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: "2px 24px" }}>
                                {g.people.map((p, pi) => (
                                    <div key={pi} style={{ padding: "12px 0", borderBottom: "1px solid var(--cs-oxblood-a18)" }}>
                                        <TeamPhoto extra={p[3]} />
                                        <b style={{ fontSize: "var(--cs-size-base)" }}>{p[0]}</b> <span style={{ color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", fontSize: "var(--cs-size-2xs)" }}>{p[1]}</span>
                                        <div style={{ color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", fontSize: "var(--cs-size-xs)", marginTop: 1 }}>{p[2]}</div>
                                        <TeamBio extra={p[3]} />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>
                ))}

                <div style={{ height: 50 }} />
            </main>

            <ShopModernFooter />
        </>
    );
};

export default TeamMain;
