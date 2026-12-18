"use client";
import ShopModernFooter from "@/layouts/footers/ShopModernFooter";
import ShopModernHeader from "@/layouts/headers/ShopModernHeader";
import CartOffcanvas from "@/components/offcanvas/CartOffcanvas";
import SearchArea from "@/components/search-area/SearchArea";
import { useState } from "react";
import useGlobalContext from "@/hooks/useContext";
import CafeIcon, { CafeIconName } from "./CafeIcons";
import { builtinKeys, type SectionKey } from "@/lib/content/sections";
import { slotText, type PageCopy } from "@/lib/content/slot-text";

// Café photography is not shot yet. Each item shows a line drawing of itself
// instead (CafeIcons). When real photos exist, add an `img` per item and render
// it in place of the icon.
type CafeItem = { id: number; title: string; price: number; icon: CafeIconName; desc?: string };
type CafeSection = { key: SectionKey<"/cafe">; heading: string; emoji: string; tint?: boolean; items: CafeItem[] };

// café items live in their own id namespace (9000+) so they never collide with shop products
const menu: CafeSection[] = [
    {
        key: "coffee", heading: "Coffee", emoji: "☕",
        items: [
            { id: 9001, title: "Drip Coffee", price: 4, icon: "drip", desc: "Rotating small-batch roast" },
            { id: 9002, title: "Cortado", price: 4.5, icon: "cortado", desc: "Equal parts espresso & milk" },
            { id: 9003, title: "Latte / Cappuccino", price: 5, icon: "latte", desc: "Silky steamed milk" },
            { id: 9004, title: "House Cold Brew", price: 5, icon: "coldbrew", desc: "Steeped 18 hours" },
            { id: 9005, title: "Mocha", price: 5.5, icon: "mocha", desc: "Espresso + dark chocolate" },
        ],
    },
    {
        key: "tea", heading: "Tea & more", emoji: "🍵", tint: true,
        items: [
            { id: 9011, title: "Loose-Leaf Tea", price: 4, icon: "tea", desc: "Ask about the daily selection" },
            { id: 9012, title: "Matcha Latte", price: 6, icon: "matcha", desc: "Ceremonial-grade matcha" },
            { id: 9013, title: "Chai Latte", price: 5.5, icon: "chai", desc: "House-spiced" },
            { id: 9014, title: "Hot Chocolate", price: 4.5, icon: "hotchocolate", desc: "Steamed, not too sweet" },
        ],
    },
    {
        key: "bites", heading: "Pastries & bites", emoji: "🥐",
        items: [
            { id: 9021, title: "Croissant", price: 4, icon: "croissant", desc: "Baked fresh daily" },
            { id: 9022, title: "Seasonal Muffin", price: 4, icon: "muffin", desc: "Ask what's in today" },
            { id: 9023, title: "Banana Bread", price: 4.5, icon: "bananabread", desc: "Toasted on request" },
            { id: 9024, title: "Cookie", price: 3, icon: "cookie", desc: "Big, chewy, warm" },
            { id: 9025, title: "Bagel & Cream Cheese", price: 5, icon: "bagel", desc: "Toasted, schmeared" },
        ],
    },
];

const wrap: React.CSSProperties = { maxWidth: 1500, margin: 0, padding: 0 };
const secPad = (bg: string): React.CSSProperties => ({ padding: "60px clamp(24px, 8vw, 90px)", background: bg, scrollMarginTop: 84 });

// Clicking an item adds it to the cart (pay at pickup, like the rest of the shop).
// `copy`: published page copy for /cafe (slots.ts); absent when none.
const CafePageMain = ({ sections, copy }: { sections?: SectionKey<"/cafe">[]; copy?: PageCopy }) => {
    const t = slotText(copy);
    const { addToCart } = useGlobalContext();
    const [added, setAdded] = useState<number | null>(null);
    const add = (it: CafeItem) => {
        addToCart({ id: it.id, title: it.title, price: it.price, image: "/assets/img/clayspace/products/product-10.jpg", link: "/cafe", quantity: 1 });
        setAdded(it.id);
        window.setTimeout(() => setAdded((cur) => (cur === it.id ? null : cur)), 1600);
    };
    return (
        <>
            <CartOffcanvas />
            <SearchArea />
            <ShopModernHeader variantClass="shop-white-header" useWhiteLogo />

            <main style={{ background: "var(--cs-cream)" }}>
                {/* hero */}
                <section style={{ minHeight: "56vh", display: "flex", alignItems: "flex-end",
                    backgroundImage: "linear-gradient(var(--cs-shadow-a30), var(--cs-shadow-a62)), url(/assets/img/clayspace/products/product-10.jpg)",
                    backgroundSize: "cover", backgroundPosition: "center" }}>
                    <div style={{ ...wrap, padding: "0 48px 60px clamp(24px, 8vw, 90px)" }}>
                        <h1 style={{ color: "#fff", fontSize: "var(--cs-size-display-l)", margin: 0, lineHeight: 1.03, letterSpacing: "-.02em" }}>
                            {t("hero.title", "The Clay Space Café")}
                        </h1>
                    </div>
                </section>

                {/* product grids — shop layout; each card adds the item to the cart */}
                {/* Menu sections in snapshot order (src/lib/content/sections.ts, "/cafe"); the hero above is locked. */}
                {(sections ?? builtinKeys("/cafe")).flatMap((k) => menu.filter((m) => m.key === k)).map((s) => (
                    <section key={s.key} id={s.key} style={secPad(s.tint ? "var(--cs-classes-ground)" : "var(--cs-cream)")}>
                        <div style={wrap}>
                            <h2 style={{ fontSize: "var(--cs-size-heading)", letterSpacing: "-.02em", margin: "0 0 28px" }}>{s.heading}</h2>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 24 }}>
                                {s.items.map((it) => (
                                    <button key={it.id} type="button" onClick={() => add(it)} aria-label={`Add ${it.title} to cart, $${it.price.toFixed(2)}`}
                                        className={`cs-cafe-card${added === it.id ? " is-added" : ""}`}
                                        style={{ textDecoration: "none", color: "inherit", display: "flex", flexDirection: "column", background: "none", border: 0, padding: 0, font: "inherit", textAlign: "left", cursor: "pointer" }}>
                                        <div className="cs-cafe-tile" style={{ position: "relative", aspectRatio: "1 / 1", borderRadius: "var(--cs-radius-card)", background: "var(--cs-peach)", color: "var(--cs-oxblood)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", marginBottom: 16 }}>
                                            <CafeIcon name={it.icon} />
                                            <div className="cs-cafe-hover" style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "13px 16px", textAlign: "center", background: "var(--cs-shadow-a80)", color: "#fff", fontWeight: "var(--cs-weight-bold)", letterSpacing: ".08em", textTransform: "uppercase", fontSize: "var(--cs-size-2xs)", opacity: 0, transform: "translateY(100%)", transition: "opacity .3s ease, transform .3s ease" }}>{added === it.id ? "Added ✓" : "Add to cart +"}</div>
                                        </div>
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
                                            <div style={{ fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-lg)", letterSpacing: "-.01em", lineHeight: 1.2 }}>{it.title}</div>
                                            <div style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-lg)", whiteSpace: "nowrap" }}>${it.price.toFixed(2)}</div>
                                        </div>
                                        {it.desc && <div style={{ color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", fontSize: "var(--cs-size-xs)", margin: "5px 0 0" }}>{it.desc}</div>}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </section>
                ))}
            </main>

            <style dangerouslySetInnerHTML={{ __html: ".cs-cafe-card:hover .cs-cafe-hover,.cs-cafe-card:focus-visible .cs-cafe-hover,.cs-cafe-card.is-added .cs-cafe-hover{opacity:1 !important;transform:translateY(0) !important}.cs-cafe-card.is-added .cs-cafe-hover{background:var(--cs-orange) !important}.cs-cafe-tile svg{transition:transform .3s ease}.cs-cafe-card:hover .cs-cafe-tile svg{transform:translateY(-8%)}" }} />
            <ShopModernFooter />
        </>
    );
};

export default CafePageMain;
