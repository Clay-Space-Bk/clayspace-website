"use client";
import ShopModernFooter from "@/layouts/footers/ShopModernFooter";
import ShopModernHeader from "@/layouts/headers/ShopModernHeader";
import CartOffcanvas from "@/components/offcanvas/CartOffcanvas";
import SearchArea from "@/components/search-area/SearchArea";
import ProductQuickViewModal from "@/components/modals/ProductQuickViewModal";
import Link from "next/link";
import { useState } from "react";

// Home tiles mirror the live-site landing sections, in our shop-card style.
const tiles = [
    { title: "Adult Classes", href: "/classes", img: "/assets/img/clayspace/products/product-01.jpg", desc: "Semester wheel & handbuilding, TryNight & ClayDate" },
    { title: "For Kids", href: "/camps", img: "/assets/img/clayspace/products/product-05.jpg", desc: "After-school, summer camps & family ClayDates" },
    { title: "Workshops", href: "/workshops", img: "/assets/img/clayspace/products/product-08.jpg", desc: "One-off deep dives on a single technique" },
    { title: "Membership", href: "/membership", img: "/assets/img/clayspace/about/about-3.jpg", desc: "Independent studio access for every level" },
    { title: "Private Lessons & Parties", href: "/events", img: "/assets/img/clayspace/about/about-6.jpg", desc: "1-on-1 lessons, date nights & celebrations" },
    { title: "Events", href: "/events", img: "/assets/img/clayspace/about/about-1.jpg", desc: "Markets, open studios & community nights" },
    { title: "Gift Cards", href: "/gift-cards", img: "/assets/img/clayspace/products/product-04.jpg", desc: "Give the gift of clay" },
];

const wrap: React.CSSProperties = { maxWidth: 1500, margin: 0, padding: 0 };

const StudioHomeMain = () => {
    const [email, setEmail] = useState("");
    const [joined, setJoined] = useState(false);

    return (
        <>
            <CartOffcanvas />
            <SearchArea />
            <ProductQuickViewModal />
            <ShopModernHeader variantClass="shop-white-header" useWhiteLogo />

            <main style={{ background: "#FFFDFB" }}>
                {/* hero */}
                <section style={{ minHeight: "78vh", display: "flex", alignItems: "flex-end",
                    backgroundImage: "linear-gradient(rgba(26,20,17,.30), rgba(26,20,17,.62)), url(/assets/img/home3.jpg)",
                    backgroundSize: "cover", backgroundPosition: "center" }}>
                    <div style={{ padding: "0 48px 72px clamp(24px, 8vw, 90px)" }}>
                        <span style={{ color: "#F98A5B", fontWeight: 800, letterSpacing: ".14em", textTransform: "uppercase", fontSize: ".8rem" }}>Greenpoint, Brooklyn</span>
                        <h1 style={{ color: "#fff", fontSize: "clamp(2.6rem,7vw,5rem)", margin: "12px 0 0", lineHeight: 1.02, letterSpacing: "-.02em" }}>
                            Welcome to Clay Space
                        </h1>
                        <p style={{ color: "rgba(255,255,255,.9)", maxWidth: 560, fontSize: "1.1rem", lineHeight: 1.55, margin: "18px 0 0" }}>
                            A ceramics center offering memberships, classes, and community events for clay artists at every level.
                        </p>
                    </div>
                </section>

                {/* category tiles */}
                <section style={{ padding: "70px clamp(24px, 8vw, 90px) 30px" }}>
                    <div style={wrap}>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 24 }}>
                            {tiles.map((t) => (
                                <Link key={t.title} href={t.href} className="cs-home-tile" style={{ textDecoration: "none", color: "inherit", display: "flex", flexDirection: "column" }}>
                                    <div style={{ position: "relative", aspectRatio: "4 / 3", backgroundImage: `url(${t.img})`, backgroundSize: "cover", backgroundPosition: "center", overflow: "hidden", marginBottom: 16 }}>
                                        <div className="cs-home-hover" style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "13px 16px", textAlign: "center", background: "rgba(26,20,17,.82)", color: "#fff", fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", fontSize: ".8rem", opacity: 0, transform: "translateY(100%)", transition: "opacity .3s ease, transform .3s ease" }}>Explore →</div>
                                    </div>
                                    <div style={{ fontWeight: 800, fontSize: "1.25rem", letterSpacing: "-.01em" }}>{t.title}</div>
                                    <div style={{ color: "#7a726b", fontSize: ".92rem", margin: "5px 0 0", lineHeight: 1.45 }}>{t.desc}</div>
                                </Link>
                            ))}
                        </div>
                    </div>
                </section>

                {/* hours */}
                <section style={{ padding: "50px clamp(24px, 8vw, 90px)", background: "#F7DFCE" }}>
                    <div style={{ ...wrap, display: "flex", flexWrap: "wrap", gap: "20px 64px", alignItems: "baseline" }}>
                        <h2 style={{ fontSize: "clamp(1.5rem,3vw,2.1rem)", letterSpacing: "-.02em", margin: 0 }}>Clay Space Hours</h2>
                        <div style={{ fontSize: "1.05rem", color: "#3c352f", lineHeight: 1.7 }}>
                            <div><strong>Daily 10am – 9:30pm</strong> &nbsp;·&nbsp; Summer hours 10am – 9pm</div>
                            <div style={{ color: "#7a726b" }}>Non-members &amp; students by appointment &nbsp;·&nbsp; 275 Calyer Street, Brooklyn NY 11222</div>
                        </div>
                    </div>
                </section>

                {/* about us */}
                <section style={{ padding: "80px clamp(24px, 8vw, 90px)" }}>
                    <div style={{ maxWidth: 820 }}>
                        <span style={{ color: "var(--cs-orange)", fontWeight: 800, letterSpacing: ".12em", textTransform: "uppercase", fontSize: ".78rem" }}>About us</span>
                        <p style={{ fontSize: "clamp(1.3rem,2.4vw,1.7rem)", lineHeight: 1.5, color: "#1F1A17", margin: "16px 0 26px", letterSpacing: "-.01em" }}>
                            Clay Space is a ceramic center offering memberships, classes and community events that uplift and nurture clay artists and makers at every level of growth. We envision a world where clay-making — as a process, a craft and an artform — is valued, elevated and accessible to everyone.
                        </p>
                        <Link href="/about" className="cs-btn" style={{ display: "inline-block", fontWeight: 800, padding: "13px 28px", textDecoration: "none", letterSpacing: ".02em" }}>Read our story</Link>
                    </div>
                </section>

                {/* mailing list */}
                <section style={{ padding: "70px clamp(24px, 8vw, 90px)", background: "#1F1A17" }}>
                    <div style={{ maxWidth: 640 }}>
                        <h2 style={{ color: "#fff", fontSize: "clamp(1.6rem,3vw,2.2rem)", letterSpacing: "-.02em", margin: "0 0 10px" }}>Join the mailing list</h2>
                        <p style={{ color: "rgba(255,255,255,.75)", lineHeight: 1.6, margin: "0 0 22px" }}>
                            Get notified of upcoming classes, workshops, and events.
                        </p>
                        {joined ? (
                            <p style={{ color: "#F98A5B", fontWeight: 700, fontSize: "1.1rem", margin: 0 }}>Thanks — you&rsquo;re on the list! ✦</p>
                        ) : (
                            <form onSubmit={(e) => { e.preventDefault(); if (email.trim()) setJoined(true); }}
                                style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                                    placeholder="Your email address" aria-label="Email address"
                                    style={{ flex: "1 1 260px", minWidth: 0, padding: "14px 16px", border: "1px solid rgba(255,255,255,.25)", background: "rgba(255,255,255,.06)", color: "#fff", fontSize: "1rem", borderRadius: 0 }} />
                                <button type="submit" className="cs-btn" style={{ border: "none", fontWeight: 800, padding: "14px 28px", fontSize: "1rem", letterSpacing: ".02em" }}>Join</button>
                            </form>
                        )}
                    </div>
                </section>
            </main>

            <style dangerouslySetInnerHTML={{ __html: ".cs-home-tile:hover .cs-home-hover{opacity:1 !important;transform:translateY(0) !important}" }} />
            <ShopModernFooter />
        </>
    );
};

export default StudioHomeMain;
