"use client";
import ShopModernFooter from "@/layouts/footers/ShopModernFooter";
import ShopModernHeader from "@/layouts/headers/ShopModernHeader";
import CartOffcanvas from "@/components/offcanvas/CartOffcanvas";
import SearchArea from "@/components/search-area/SearchArea";
import ProductQuickViewModal from "@/components/modals/ProductQuickViewModal";
import Link from "next/link";

const wrap: React.CSSProperties = { maxWidth: 1080, margin: 0, padding: 0 };
const sec = (bg = "#FFFDFB"): React.CSSProperties => ({ padding: "44px 48px 44px clamp(24px, 14vw, 140px)", background: bg });
const card: React.CSSProperties = { background: "#F7DFCE", borderRadius: 0, padding: "24px 26px" };
const h2: React.CSSProperties = { fontSize: "clamp(1.4rem,3vw,1.9rem)", letterSpacing: "-.02em", margin: "0 0 4px" };
const rowLabel: React.CSSProperties = { color: "#7a5a48", fontSize: ".72rem", fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase" };

// demo account — a member who also takes classes
const account = {
    name: "Maya Alvarez",
    email: "maya.alvarez@gmail.com",
    phone: "(718) 555-0142",
    memberSince: "March 2024",
    pronouns: "she/her",
};

const DataRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div style={{ padding: "10px 0", borderBottom: "1px solid rgba(122,90,72,.18)" }}>
        <div style={rowLabel}>{label}</div>
        <div style={{ color: "#1F1A17", fontWeight: 600, marginTop: 2 }}>{value}</div>
    </div>
);

const orders = [
    ["Aug 10, 2026", "Center & Throw — Semester (Fall 2026)", "$760.00"],
    ["Aug 10, 2026", "Communal Membership — August", "$210.00"],
    ["Jul 2, 2026", "Programs Gift Card — $200", "$200.00"],
    ["Jun 18, 2026", "Studio Tote Bag · 25 lb Stoneware Clay", "$60.00"],
    ["Jun 5, 2026", "Café — Latte, Croissant", "$9.00"],
];

const AccountMain = () => {
    return (
        <>
            <CartOffcanvas />
            <SearchArea />
            <ProductQuickViewModal />
            <ShopModernHeader variantClass="shop-white-header" useWhiteLogo />

            <main>
                {/* header */}
                <section style={{ ...sec("#1F1A17"), paddingTop: 150 }}>
                    <div style={wrap}>
                        <div style={rowLabel}>Your Account</div>
                        <h1 style={{ color: "#fff", fontSize: "clamp(2rem,5vw,3.2rem)", letterSpacing: "-.02em", margin: ".2rem 0 14px" }}>{account.name}</h1>
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                            <span style={{ background: "#F7DFCE", color: "#3E3429", fontWeight: 800, fontSize: ".82rem", padding: "6px 14px", borderRadius: 999 }}>Communal Member</span>
                            <span style={{ background: "rgba(247,223,206,.18)", color: "#F7DFCE", fontWeight: 800, fontSize: ".82rem", padding: "6px 14px", borderRadius: 999, border: "1px solid rgba(247,223,206,.4)" }}>Enrolled Student · Fall 2026</span>
                            <span style={{ color: "rgba(255,255,255,.6)", fontSize: ".82rem", alignSelf: "center" }}>Member since {account.memberSince}</span>
                        </div>
                    </div>
                </section>

                {/* member + student cards */}
                <section style={sec()}>
                    <div style={{ ...wrap, display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))", gap: 22 }}>

                        {/* MEMBERSHIP */}
                        <div style={card}>
                            <h2 style={h2}>Membership</h2>
                            <p style={{ color: "#6b4a38", fontSize: ".9rem", margin: "0 0 12px" }}>Your 24/7 studio access &amp; work area.</p>
                            <DataRow label="Tier" value="Communal — work-table" />
                            <DataRow label="Billing" value="$210.00 / month + tax" />
                            <DataRow label="Next charge" value="September 1, 2026" />
                            <DataRow label="Storage" value="Shelf C-07 (single)" />
                            <DataRow label="Studio access" value="Active · 24/7 members' entrance" />
                            <DataRow label="Kiln scheduling" value="Eligible — request via portal" />
                            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
                                <Link href="/login" className="cs-btn" style={{ display: "inline-block", fontWeight: 800, padding: "11px 22px", fontSize: ".9rem", textDecoration: "none" }}>Member portal</Link>
                                <Link href="/membership" style={{ display: "inline-block", fontWeight: 700, padding: "11px 20px", fontSize: ".9rem", color: "#B14D1D", textDecoration: "none" }}>Manage tier &rarr;</Link>
                            </div>
                        </div>

                        {/* CLASSES / STUDENT */}
                        <div style={card}>
                            <h2 style={h2}>Classes</h2>
                            <p style={{ color: "#6b4a38", fontSize: ".9rem", margin: "0 0 12px" }}>Your enrollment, bench time &amp; firings.</p>
                            <DataRow label="Current class" value="Center & Throw — Sundays 1–4pm (Fall 2026)" />
                            <DataRow label="Semester" value="Sept 13 – Dec 12, 2026" />
                            <DataRow label="Bench time" value="4 hrs/week included · 2.5 hrs left this week" />
                            <DataRow label="Firing" value="Included in class · 7¢ per cubic inch" />
                            <DataRow label="Pieces ready for pickup" value={<span style={{ color: "#B14D1D", fontWeight: 800 }}>3 ready</span>} />
                            <DataRow label="Makeups remaining" value="2 of 3 this semester" />
                            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
                                <Link href="/login" className="cs-btn" style={{ display: "inline-block", fontWeight: 800, padding: "11px 22px", fontSize: ".9rem", textDecoration: "none" }}>Student portal</Link>
                                <Link href="/classes" style={{ display: "inline-block", fontWeight: 700, padding: "11px 20px", fontSize: ".9rem", color: "#B14D1D", textDecoration: "none" }}>Browse classes &rarr;</Link>
                            </div>
                        </div>
                    </div>
                </section>

                {/* profile + orders */}
                <section style={sec("#f6f3f0")}>
                    <div style={{ ...wrap, display: "grid", gridTemplateColumns: "minmax(280px,1fr) minmax(0,1.4fr)", gap: 22, alignItems: "start" }} className="cs-account-grid">

                        {/* PROFILE */}
                        <div style={{ ...card, background: "#fff", border: "1px solid #ece7e2" }}>
                            <h2 style={{ ...h2, fontSize: "1.3rem" }}>Profile</h2>
                            <DataRow label="Name" value={<>{account.name} <span style={{ color: "#9a928c", fontWeight: 400, fontSize: ".85rem" }}>{account.pronouns}</span></>} />
                            <DataRow label="Email" value={<a href={`mailto:${account.email}`} style={{ color: "#B14D1D", fontWeight: 600 }}>{account.email}</a>} />
                            <DataRow label="Phone" value={account.phone} />
                            <DataRow label="Password" value="••••••••••" />
                            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
                                <button type="button" className="cs-btn" style={{ fontWeight: 800, padding: "11px 22px", fontSize: ".9rem", border: 0 }}>Edit profile</button>
                                <Link href="/login" style={{ display: "inline-block", fontWeight: 700, padding: "11px 16px", fontSize: ".9rem", color: "#9a928c", textDecoration: "none" }}>Sign out</Link>
                            </div>
                        </div>

                        {/* ORDER HISTORY */}
                        <div style={{ ...card, background: "#fff", border: "1px solid #ece7e2" }}>
                            <h2 style={{ ...h2, fontSize: "1.3rem" }}>Order history</h2>
                            <p style={{ color: "#7a726b", fontSize: ".88rem", margin: "0 0 10px" }}>Classes, memberships, gift cards, shop &amp; café.</p>
                            {orders.map(([date, item, amt], i) => (
                                <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 14, padding: "11px 0", borderBottom: "1px solid #ece7e2" }}>
                                    <div>
                                        <div style={{ fontWeight: 600, color: "#1F1A17", fontSize: ".95rem" }}>{item}</div>
                                        <div style={{ color: "#9a928c", fontSize: ".8rem" }}>{date}</div>
                                    </div>
                                    <div style={{ fontWeight: 800, whiteSpace: "nowrap" }}>{amt}</div>
                                </div>
                            ))}
                            <Link href="/cart" style={{ display: "inline-block", marginTop: 14, color: "var(--cs-orange)", fontWeight: 700, fontSize: ".9rem" }}>View current cart &rarr;</Link>
                        </div>
                    </div>
                </section>

                {/* resources */}
                <section style={{ ...sec(), paddingTop: 8, paddingBottom: 60 }}>
                    <div style={{ ...wrap, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap", borderTop: "1px solid #ece7e2", paddingTop: 22 }}>
                        <div>
                            <div style={{ ...rowLabel, color: "#7a726b" }}>Resources</div>
                            <div style={{ color: "#5a524c", fontSize: ".92rem", marginTop: 2 }}>Brand colors, type, buttons &amp; components in one place.</div>
                        </div>
                        <Link href="/style-guide" className="cs-btn" style={{ display: "inline-block", fontWeight: 800, padding: "11px 22px", fontSize: ".9rem", textDecoration: "none" }}>View style guide &rarr;</Link>
                    </div>
                </section>
            </main>

            <ShopModernFooter />

            <style dangerouslySetInnerHTML={{ __html: `@media (max-width: 820px){ .cs-account-grid{ grid-template-columns: 1fr !important; } }` }} />
        </>
    );
};

export default AccountMain;
