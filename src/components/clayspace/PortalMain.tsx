"use client";
import ShopModernFooter from "@/layouts/footers/ShopModernFooter";
import ShopModernHeader from "@/layouts/headers/ShopModernHeader";
import CartOffcanvas from "@/components/offcanvas/CartOffcanvas";
import SearchArea from "@/components/search-area/SearchArea";
import Link from "next/link";

export interface PortalProps {
    title: string;
    intro: string;
    bullets?: string[];
    loginLabel?: string;
    /** Where the log-in button goes. External URLs open in a new tab. */
    loginHref?: string;
    heroImg?: string;
}

const PortalMain = ({ title, intro, bullets, loginLabel = "Log in", loginHref = "/login", heroImg = "/assets/img/clayspace/about/about-2.jpg" }: PortalProps) => {
    return (
        <>
            <CartOffcanvas />
            <SearchArea />
            <ShopModernHeader variantClass="shop-white-header" useWhiteLogo />

            <main style={{ background: "var(--cs-cream)" }}>
                {/* hero */}
                <section
                    style={{
                        minHeight: "60vh",
                        display: "flex",
                        alignItems: "flex-end",
                        backgroundImage: `linear-gradient(var(--cs-shadow-a35), var(--cs-shadow-a55)), url(${heroImg})`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                    }}
                >
                    <div style={{ padding: "0 48px 70px clamp(24px, 14vw, 140px)" }}>
                        <h1 style={{ color: "#fff", fontSize: "var(--cs-size-display-xl)", margin: 0, lineHeight: 1.02, letterSpacing: "-.02em" }}>
                            {title}
                        </h1>
                    </div>
                </section>

                {/* intro + login */}
                <section style={{ padding: "80px 48px 40px clamp(24px, 14vw, 140px)" }}>
                    <div style={{ maxWidth: 820, margin: 0 }}>
                        <p style={{ fontSize: "var(--cs-size-2xl)", lineHeight: 1.6, color: "var(--cs-oxblood)", margin: 0 }}>{intro}</p>

                        {bullets && bullets.length > 0 && (
                            <ul style={{ listStyle: "none", padding: 0, margin: "36px 0 0" }}>
                                {bullets.map((b, i) => (
                                    <li key={i} style={{ display: "flex", gap: 14, alignItems: "flex-start", padding: "12px 0", borderBottom: "1px solid var(--cs-oxblood-a18)" }}>
                                        <span style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-base)", lineHeight: 1.5, flex: "none" }}>&mdash;</span>
                                        <span style={{ color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", fontSize: "var(--cs-size-base)", lineHeight: 1.55 }}>{b}</span>
                                    </li>
                                ))}
                            </ul>
                        )}

                        <div style={{ marginTop: 40 }}>
                            {/^https?:/.test(loginHref) ? (
                                <a href={loginHref} target="_blank" rel="noopener" className="cs-btn" style={{ display: "inline-block", fontWeight: "var(--cs-weight-bold)", padding: "13px 28px", textDecoration: "none", letterSpacing: ".02em" }}>
                                    {loginLabel} <span aria-hidden="true">&#8599;</span>
                                </a>
                            ) : (
                                <Link href={loginHref} className="cs-btn" style={{ display: "inline-block", fontWeight: "var(--cs-weight-bold)", padding: "13px 28px", textDecoration: "none", letterSpacing: ".02em" }}>
                                    {loginLabel}
                                </Link>
                            )}
                            <p style={{ color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", fontSize: "var(--cs-size-sm)", marginTop: 18 }}>
                                Need help getting in? <Link href="/contact" style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)", textDecoration: "none" }}>Contact the studio</Link>.
                            </p>
                        </div>
                    </div>
                </section>

                <div style={{ height: 50 }} />
            </main>

            <ShopModernFooter />
        </>
    );
};

export default PortalMain;
