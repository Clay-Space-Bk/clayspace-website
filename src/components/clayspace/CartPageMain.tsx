"use client";
import ShopModernFooter from "@/layouts/footers/ShopModernFooter";
import ShopModernHeader from "@/layouts/headers/ShopModernHeader";
import CartOffcanvas from "@/components/offcanvas/CartOffcanvas";
import SearchArea from "@/components/search-area/SearchArea";
import useGlobalContext from "@/hooks/useContext";
import Image from "next/image";
import Link from "next/link";

const wrap: React.CSSProperties = { maxWidth: 1120, margin: 0, padding: 0 };
const sec: React.CSSProperties = { padding: "150px 48px 90px clamp(24px, 14vw, 140px)", background: "var(--cs-cream)", minHeight: "70vh" };
const kicker: React.CSSProperties = { color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)", letterSpacing: ".12em", textTransform: "uppercase", fontSize: "var(--cs-size-3xs)" };

const CartPageMain = () => {
    const { cartItems, incQty, decQty, removeFromCart, cartTotal, cartCount } = useGlobalContext();
    const NYC_TAX = 0.08875; // NY 4% + NYC 4.5% + MCTD 0.375%
    const tax = cartTotal * NYC_TAX;
    const total = cartTotal + tax;

    return (
        <>
            <CartOffcanvas />
            <SearchArea />
            <ShopModernHeader variantClass="shop-white-header" useWhiteLogo />

            <main>
                <section style={sec}>
                    <div style={wrap}>
                        <h1 style={{ ...kicker, display: "block", margin: "0 0 30px" }}>
                            Your Cart{cartCount > 0 ? ` · ${cartCount} ${cartCount === 1 ? "item" : "items"}` : ""}
                        </h1>

                        {cartItems.length === 0 ? (
                            <div style={{ padding: "40px 0", color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)" }}>
                                <p style={{ fontSize: "var(--cs-size-lg)", margin: "0 0 22px" }}>Your cart is empty — let&rsquo;s fix that.</p>
                                <Link href="/shop" className="cs-btn" style={cta}>Browse the shop</Link>
                            </div>
                        ) : (
                            <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 340px", gap: 40, alignItems: "start" }} className="cs-cart-grid">
                                {/* line items */}
                                <div>
                                    {cartItems.map((item) => (
                                        <div key={item.id} style={{ display: "grid", gridTemplateColumns: "84px 1fr auto", gap: 18, alignItems: "center", padding: "18px 0", borderBottom: "1px solid var(--cs-oxblood-a18)" }}>
                                            <div style={{ width: 84, height: 84, borderRadius: 0, overflow: "hidden", background: "var(--cs-cream)", position: "relative" }}>
                                                <Image src={item.image} alt={item.title} fill sizes="84px" style={{ objectFit: "cover" }} />
                                            </div>
                                            <div>
                                                <Link href={item.link || "#"} style={{ fontWeight: "var(--cs-weight-bold)", color: "var(--cs-oxblood)", fontSize: "var(--cs-size-base)" }}>{item.title}</Link>
                                                <div style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)", marginTop: 4 }}>${item.price.toFixed(2)}</div>
                                                <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 10 }}>
                                                    <button onClick={() => decQty(item.id)} style={qtyBtn} aria-label="Decrease">&minus;</button>
                                                    <span style={{ minWidth: 22, textAlign: "center", fontWeight: "var(--cs-weight-bold)" }}>{item.quantity}</span>
                                                    <button onClick={() => incQty(item.id)} style={qtyBtn} aria-label="Increase">+</button>
                                                    <button onClick={() => removeFromCart(item.id)} style={{ marginLeft: 8, background: "none", border: "none", color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", cursor: "pointer", fontSize: "var(--cs-size-xs)", textDecoration: "underline" }}>Remove</button>
                                                </div>
                                            </div>
                                            <div style={{ fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-lg)", whiteSpace: "nowrap" }}>${(item.price * item.quantity).toFixed(2)}</div>
                                        </div>
                                    ))}
                                    <Link href="/shop" style={{ display: "inline-block", marginTop: 22, color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)" }}>&larr; Continue shopping</Link>
                                </div>

                                {/* summary */}
                                <aside style={{ background: "var(--cs-classes-ground)", borderRadius: "var(--cs-radius-card)", padding: "26px 24px", position: "sticky", top: 100 }}>
                                    <h4 style={{ fontSize: "var(--cs-size-xl)", margin: "0 0 16px" }}>Order summary</h4>
                                    <Row label="Subtotal" value={`$${cartTotal.toFixed(2)}`} />
                                    <Row label="Sales tax (NY · 8.875%)" value={`$${tax.toFixed(2)}`} />
                                    <div style={{ borderTop: "1px solid var(--cs-oxblood-a18)", margin: "14px 0", paddingTop: 14, display: "flex", justifyContent: "space-between", fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-xl)" }}>
                                        <span>Total</span><span>${total.toFixed(2)}</span>
                                    </div>
                                    <Link href="/checkout" className="cs-btn" style={{ ...cta, display: "block", textAlign: "center", width: "100%" }}>Proceed to checkout</Link>
                                    <p style={{ fontSize: "var(--cs-size-2xs)", color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", textAlign: "center", margin: "12px 0 0" }}>Taxes shown; pickup at the studio.</p>
                                </aside>
                            </div>
                        )}
                    </div>
                </section>
            </main>

            <ShopModernFooter />

            <style dangerouslySetInnerHTML={{ __html: `@media (max-width: 900px){ .cs-cart-grid{ grid-template-columns: 1fr !important; } }` }} />
        </>
    );
};

const Row = ({ label, value }: { label: string; value: string }) => (
    <div style={{ display: "flex", justifyContent: "space-between", color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", padding: "5px 0" }}>
        <span>{label}</span><span style={{ fontWeight: "var(--cs-weight-bold)" }}>{value}</span>
    </div>
);

const qtyBtn: React.CSSProperties = { width: 30, height: 30, borderRadius: "var(--cs-radius-interactive)", border: "1px solid var(--cs-oxblood-a18)", background: "var(--cs-form-fill)", color: "var(--cs-oxblood)", fontSize: "var(--cs-size-lg)", lineHeight: 1, cursor: "pointer" };
const cta: React.CSSProperties = { background: "var(--cs-orange)", color: "#fff", fontWeight: "var(--cs-weight-bold)", padding: "13px 26px", borderRadius: "var(--cs-radius-interactive)", textDecoration: "none", display: "inline-block" };

export default CartPageMain;
