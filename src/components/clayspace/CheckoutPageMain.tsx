"use client";
import ShopModernFooter from "@/layouts/footers/ShopModernFooter";
import ShopModernHeader from "@/layouts/headers/ShopModernHeader";
import CartOffcanvas from "@/components/offcanvas/CartOffcanvas";
import SearchArea from "@/components/search-area/SearchArea";
import useGlobalContext from "@/hooks/useContext";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { checkout } from "@/lib/integrations";
import { submitForm, formFields } from "@/lib/integrations/submitForm";

/* Checkout for the cart — tools, clay, ceramics, café. (Classes, camps and
   gift cards are sold on Sawyer and never reach this cart.)

   This page never takes card details. With a payment provider configured
   (src/lib/integrations → checkout) it hands the cart to that provider's
   hosted checkout. Without one it sends the order to the studio as a
   request, to be paid at pickup. */

const wrap: React.CSSProperties = { maxWidth: 1120, margin: 0, padding: 0 };
const sec: React.CSSProperties = { padding: "150px 48px 90px clamp(24px, 14vw, 140px)", background: "var(--cs-cream)", minHeight: "70vh" };
const kicker: React.CSSProperties = { color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)", letterSpacing: ".12em", textTransform: "uppercase", fontSize: "var(--cs-size-3xs)" };
const label: React.CSSProperties = { display: "block", fontSize: "var(--cs-size-2xs)", fontWeight: "var(--cs-weight-bold)", color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", letterSpacing: ".04em", textTransform: "uppercase", margin: "0 0 6px" };
const input: React.CSSProperties = { width: "100%", padding: "12px 14px", borderRadius: "var(--cs-radius-interactive)", border: "1px solid var(--cs-oxblood-a18)", background: "var(--cs-form-fill)", fontSize: "var(--cs-size-md)", outline: "none" };
const cta: React.CSSProperties = { background: "var(--cs-orange)", color: "#fff", fontWeight: "var(--cs-weight-bold)", padding: "14px 26px", borderRadius: "var(--cs-radius-interactive)", border: "none", cursor: "pointer", width: "100%", fontSize: "var(--cs-size-base)" };

const CheckoutPageMain = () => {
    const { cartItems, cartTotal, clearCart } = useGlobalContext();
    const [placed, setPlaced] = useState<false | "endpoint" | "email">(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [tipPct, setTipPct] = useState(18); // café-style default; 0 = no tip
    const NYC_TAX = 0.08875; // NY 4% + NYC 4.5% + MCTD 0.375%
    const tax = cartTotal * NYC_TAX;
    const tip = cartTotal * (tipPct / 100);
    const total = cartTotal + tax + tip;
    const tipOptions = [0, 15, 18, 20];

    // Shopify cart permalink: every item needs a mapped variant, or we fall
    // back to an order request rather than drop something from the order.
    const shopifyUrl = (() => {
        if (checkout.provider !== "shopify" || !checkout.shopifyDomain) return null;
        const parts = cartItems.map((i) => {
            const v = checkout.shopifyVariants[String(i.id)];
            return v ? `${v}:${i.quantity}` : null;
        });
        if (parts.some((p) => !p)) return null;
        return `https://${checkout.shopifyDomain}/cart/${parts.join(",")}`;
    })();

    const placeOrder = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (shopifyUrl) { window.location.href = shopifyUrl; return; }
        setBusy(true); setError(null);
        const f = formFields(e.currentTarget);
        const lines = cartItems.map((i) => `${i.quantity} × ${i.title} — $${(i.price * i.quantity).toFixed(2)}`).join("\n");
        const r = await submitForm("orders", {
            ...f,
            Order: lines,
            Subtotal: `$${cartTotal.toFixed(2)}`,
            Tip: tipPct ? `${tipPct}% ($${tip.toFixed(2)})` : "none",
            "Estimated total": `$${total.toFixed(2)}`,
        }, { subject: `Order request — ${f["First name"] ?? ""} ${f["Last name"] ?? ""}`.trim() });
        setBusy(false);
        if (!r.ok) { setError(r.error); return; }
        setPlaced(r.via);
        clearCart();
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    return (
        <>
            <CartOffcanvas />
            <SearchArea />
            <ShopModernHeader variantClass="shop-white-header" useWhiteLogo />

            <main>
                <section style={sec}>
                    <div style={wrap}>
                        {placed ? (
                            <div style={{ maxWidth: 560 }}>
                                <h1 style={{ fontSize: "var(--cs-size-display-s)", letterSpacing: "-.02em", margin: "0 0 16px" }}>
                                    {placed === "email" ? "Almost there" : "Thank you!"}
                                </h1>
                                <p style={{ color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", fontSize: "var(--cs-size-lg)", lineHeight: 1.6, margin: "0 0 26px" }}>
                                    {placed === "email"
                                        ? "Your mail app has opened with your order filled in — press send and we'll confirm by email. You pay at pickup."
                                        : "We have your order request. We'll email you to confirm, and you pay at pickup at 275 Calyer Street, Greenpoint."}
                                </p>
                                <Link href="/shop" className="cs-btn" style={{ ...cta, display: "inline-block", width: "auto", textDecoration: "none" }}>Continue shopping</Link>
                            </div>
                        ) : cartItems.length === 0 ? (
                            <div>
                                <h1 style={{ fontSize: "var(--cs-size-display-s)", letterSpacing: "-.02em", margin: "0 0 16px" }}>Your cart is empty</h1>
                                <p style={{ color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", margin: "0 0 22px" }}>Add something you love before checking out.</p>
                                <Link href="/shop" className="cs-btn" style={{ ...cta, display: "inline-block", width: "auto", textDecoration: "none" }}>Browse the shop</Link>
                            </div>
                        ) : (
                            <>
                                <h1 style={{ fontSize: "var(--cs-size-display-s)", letterSpacing: "-.02em", margin: "0 0 22px" }}>Checkout</h1>

                                <form onSubmit={placeOrder} style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 360px", gap: 40, alignItems: "start" }} className="cs-checkout-grid">
                                    {/* details */}
                                    <div>
                                        <h4 style={{ fontSize: "var(--cs-size-lg)", margin: "0 0 16px" }}>Contact details</h4>
                                        <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 480 }}>
                                            <Field label="First name" name="First name" />
                                            <Field label="Last name" name="Last name" />
                                            <Field label="Email" name="Email" type="email" />
                                            <Field label="Phone" name="Phone" type="tel" />
                                        </div>
                                        <p style={{ fontSize: "var(--cs-size-xs)", color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", margin: "12px 0 0", maxWidth: 480 }}>Pickup at the studio — 275 Calyer Street, Greenpoint. We&rsquo;ll text you when it&rsquo;s ready.</p>

                                        <h4 style={{ fontSize: "var(--cs-size-lg)", margin: "28px 0 10px" }}>Payment</h4>
                                        <p style={{ fontSize: "var(--cs-size-sm)", color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", margin: 0, maxWidth: 480, lineHeight: 1.6 }}>
                                            {shopifyUrl
                                                ? "You'll pay on our secure checkout page in the next step."
                                                : "Online payment isn't open yet. Send your order and we'll confirm by email — you pay at pickup."}
                                        </p>
                                        {error && <p role="alert" style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)", margin: "14px 0 0" }}>{error} Please try again, or email info@clayspacebk.com.</p>}
                                    </div>

                                    {/* summary */}
                                    <aside style={{ background: "var(--cs-classes-ground)", borderRadius: "var(--cs-radius-card)", padding: "26px 24px", position: "sticky", top: 100 }}>
                                        <h4 style={{ fontSize: "var(--cs-size-xl)", margin: "0 0 16px" }}>Your order</h4>
                                        {cartItems.map((item) => (
                                            <div key={item.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 0" }}>
                                                <div style={{ width: 46, height: 46, borderRadius: 0, overflow: "hidden", background: "#fff", position: "relative", flexShrink: 0 }}>
                                                    <Image src={item.image} alt={item.title} fill sizes="46px" style={{ objectFit: "cover" }} />
                                                </div>
                                                <div style={{ flex: 1, fontSize: "var(--cs-size-xs)" }}>
                                                    <div style={{ fontWeight: "var(--cs-weight-bold)", color: "var(--cs-oxblood)" }}>{item.title}</div>
                                                    <div style={{ color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)" }}>Qty {item.quantity}</div>
                                                </div>
                                                <div style={{ fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-sm)" }}>${(item.price * item.quantity).toFixed(2)}</div>
                                            </div>
                                        ))}
                                        {/* Tip */}
                                        <div style={{ borderTop: "1px solid var(--cs-oxblood-a18)", margin: "14px 0 0", paddingTop: 14 }}>
                                            <div style={{ fontSize: "var(--cs-size-2xs)", fontWeight: "var(--cs-weight-bold)", color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", letterSpacing: ".04em", textTransform: "uppercase", marginBottom: 8 }}>Add a tip</div>
                                            <div style={{ display: "flex", gap: 8 }}>
                                                {tipOptions.map((pct) => {
                                                    const active = tipPct === pct;
                                                    return (
                                                        <button key={pct} type="button" onClick={() => setTipPct(pct)}
                                                            style={{ flex: 1, padding: "9px 0", borderRadius: "var(--cs-radius-interactive)", cursor: "pointer", fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-xs)",
                                                                border: active ? "1px solid var(--cs-orange)" : "1px solid var(--cs-oxblood-a18)",
                                                                background: active ? "var(--cs-orange)" : "#fff", color: active ? "#fff" : "var(--cs-oxblood)" }}>
                                                            {pct === 0 ? "None" : `${pct}%`}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        <div style={{ borderTop: "1px solid var(--cs-oxblood-a18)", margin: "14px 0 0", paddingTop: 14 }}>
                                            <Row label="Subtotal" value={`$${cartTotal.toFixed(2)}`} />
                                            <Row label="Est. sales tax (NY · 8.875%)" value={`$${tax.toFixed(2)}`} />
                                            {tipPct > 0 && <Row label={`Tip (${tipPct}%)`} value={`$${tip.toFixed(2)}`} />}
                                            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-xl)", marginTop: 10 }}>
                                                <span>Total</span><span>${total.toFixed(2)}</span>
                                            </div>
                                        </div>
                                        <button type="submit" disabled={busy} className="cs-btn" style={{ ...cta, marginTop: 18, opacity: busy ? .6 : 1 }}>
                                            {busy ? "Sending…" : shopifyUrl ? "Continue to payment" : "Send order request"}
                                        </button>
                                    </aside>
                                </form>
                            </>
                        )}
                    </div>
                </section>
            </main>

            <ShopModernFooter />

            <style dangerouslySetInnerHTML={{ __html: `@media (max-width: 900px){ .cs-checkout-grid{ grid-template-columns: 1fr !important; } }` }} />
        </>
    );
};

const Field = ({ label: l, name, type = "text", placeholder }: { label: string; name: string; type?: string; placeholder?: string }) => (
    <div>
        <label style={label} htmlFor={name.replace(/ /g, "-")}>{l}</label>
        <input style={input} id={name.replace(/ /g, "-")} name={name} type={type} placeholder={placeholder} required />
    </div>
);

const Row = ({ label: l, value }: { label: string; value: string }) => (
    <div style={{ display: "flex", justifyContent: "space-between", color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", padding: "5px 0" }}>
        <span>{l}</span><span style={{ fontWeight: "var(--cs-weight-bold)" }}>{value}</span>
    </div>
);

export default CheckoutPageMain;
