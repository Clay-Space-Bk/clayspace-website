"use client";
import ShopModernFooter from "@/layouts/footers/ShopModernFooter";
import ShopModernHeader from "@/layouts/headers/ShopModernHeader";
import CartOffcanvas from "@/components/offcanvas/CartOffcanvas";
import SearchArea from "@/components/search-area/SearchArea";
import React, { useState } from "react";
import { newsletter, STUDIO_PHONE } from "@/lib/integrations";
import { submitForm, formFields } from "@/lib/integrations/submitForm";
import { slotText, type PageCopy } from "@/lib/content/slot-text";

const wrap: React.CSSProperties = { maxWidth: 1080, margin: 0, padding: 0 };
const input: React.CSSProperties = {
    width: "100%", border: "1px solid var(--cs-oxblood-a18)", borderRadius: "var(--cs-radius-interactive)", background: "var(--cs-form-fill)",
    padding: "13px 14px", fontSize: "var(--cs-size-base)", color: "var(--cs-oxblood)", outline: "none", fontFamily: "inherit",
};

const routing: [string, string][] = [
    ["Adult private lessons & parties", "Book or ask about 1-on-1 lessons, TryNights, and group events."],
    ["Kids lessons & parties", "After-school, camps, ClayDates, and birthday parties for young makers."],
    ["Membership", "Apply, schedule a tour, or ask about tiers and amenities."],
    ["Outside firing", "Firing services and kiln rentals for non-members."],
    ["Careers", "Studio Tech, Monitor, Instructor, and assistant roles."],
];

// `copy`: published page copy for /contact (slots.ts); absent when none.
const ContactMain = ({ copy }: { copy?: PageCopy }) => {
    const t = slotText(copy);
    const [sent, setSent] = useState<false | "endpoint" | "email">(false);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setBusy(true); setError(null);
        const f = formFields(e.currentTarget);
        const r = await submitForm("contact", f, { subject: `Website: ${f.Subject || "Contact"}` });
        setBusy(false);
        if (r.ok) setSent(r.via); else setError(r.error);
    };

    return (
        <>
            <CartOffcanvas />
            <SearchArea />
            <ShopModernHeader variantClass="shop-white-header" useWhiteLogo />

            <main style={{ background: "var(--cs-cream)" }}>
                <section style={{ minHeight: "44vh", display: "flex", alignItems: "flex-end",
                    backgroundImage: "linear-gradient(var(--cs-shadow-a30), var(--cs-shadow-a55)), url(/assets/img/clayspace/about/about-5.jpg)",
                    backgroundSize: "cover", backgroundPosition: "center" }}>
                    <div style={{ ...wrap, padding: "0 48px 52px clamp(24px, 14vw, 140px)" }}>
                        <h1 style={{ color: "#fff", fontSize: "var(--cs-size-display-m)", margin: 0, lineHeight: 1.03, letterSpacing: "-.02em" }}>{t("hero.title", "Contact us")}</h1>
                    </div>
                </section>

                <section style={{ padding: "70px 48px 90px clamp(24px, 14vw, 140px)" }}>
                    <div style={{ ...wrap, display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1.1fr)", gap: 60, alignItems: "start" }}>

                        {/* left — studio info */}
                        <div>
                            <h2 style={{ fontSize: "var(--cs-size-3xl)", letterSpacing: "-.02em", margin: "0 0 4px" }}>{t("visit.heading", "Visit the studio")}</h2>
                            <p style={{ color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", margin: "0 0 22px", lineHeight: 1.6 }}>
                                275 Calyer Street, Greenpoint, Brooklyn, NY 11222 — a 7-minute walk from the Greenpoint Ave <b>G</b> stop.
                            </p>
                            <p style={{ color: "var(--cs-oxblood)", fontWeight: "var(--cs-weight-bold)", margin: "0 0 4px" }}>Hours</p>
                            <p style={{ color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", margin: "0 0 22px", lineHeight: 1.6 }}>
                                Mon–Sat 10am–9:30pm · Sun 10am–9pm<br /><span style={{ color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", fontSize: "var(--cs-size-sm)" }}>Summer: daily 10am–9pm · Members 24/7</span>
                            </p>
                            <p style={{ color: "var(--cs-oxblood)", fontWeight: "var(--cs-weight-bold)", margin: "0 0 6px" }}>Email</p>
                            <p style={{ margin: "0 0 26px", lineHeight: 1.9 }}>
                                <a href="mailto:info@clayspacebk.com" style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)" }}>info@clayspacebk.com</a> — general<br />
                                <a href="mailto:education@clayspacebk.com" style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)" }}>education@clayspacebk.com</a> — classes<br />
                                <a href="mailto:support@clayspacebk.com" style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)" }}>support@clayspacebk.com</a> — firing & shop
                            </p>
                            {/* Shown once a real studio line is set in src/lib/integrations
                                (STUDIO_PHONE); add `telephone` to structured-data.ts then too. */}
                            {STUDIO_PHONE && (
                                <>
                                    <p style={{ color: "var(--cs-oxblood)", fontWeight: "var(--cs-weight-bold)", margin: "0 0 6px" }}>Phone</p>
                                    <p style={{ margin: "0 0 26px", lineHeight: 1.9 }}>
                                        <a href={`tel:${STUDIO_PHONE.replace(/[^+\d]/g, "")}`} style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)" }}>{STUDIO_PHONE}</a>
                                    </p>
                                </>
                            )}
                            <p style={{ color: "var(--cs-oxblood)", fontWeight: "var(--cs-weight-bold)", margin: "0 0 8px" }}>Who to reach</p>
                            {routing.map(([t, d]) => (
                                <div key={t} style={{ padding: "9px 0", borderBottom: "1px solid var(--cs-oxblood-a18)" }}>
                                    <div style={{ fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-sm)" }}>{t}</div>
                                    <div style={{ color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", fontSize: "var(--cs-size-xs)" }}>{d}</div>
                                </div>
                            ))}
                        </div>

                        {/* right — form */}
                        <div style={{ background: "var(--cs-classes-ground)", borderRadius: 0, padding: "30px 30px 34px" }}>
                            <h2 style={{ fontSize: "var(--cs-size-3xl)", letterSpacing: "-.02em", margin: "0 0 18px" }}>Send us a note</h2>
                            {sent ? (
                                <div>
                                    <p style={{ fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-lg)", margin: "0 0 8px" }}>
                                        {sent === "email" ? "Your email is ready — just press send." : "Thanks — we'll be in touch by email."}
                                    </p>
                                    <button type="button" onClick={() => setSent(false)} className="cs-btn" style={{ fontWeight: "var(--cs-weight-bold)", border: 0, padding: "12px 24px", marginTop: 10 }}>Send another</button>
                                </div>
                            ) : (
                            <form onSubmit={onSubmit}>
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                                    <input style={input} name="First name" placeholder="First name" aria-label="First name" required />
                                    <input style={input} name="Last name" placeholder="Last name" aria-label="Last name" required />
                                </div>
                                <input style={{ ...input, marginBottom: 12 }} name="Email" type="email" placeholder="Email" aria-label="Email" required />
                                <input style={{ ...input, marginBottom: 12 }} name="Subject" placeholder="Subject" aria-label="Subject" required />
                                <textarea style={{ ...input, minHeight: 130, resize: "vertical", marginBottom: 8 }} name="Message" placeholder="Message" aria-label="Message" required />
                                <p style={{ color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", fontSize: "var(--cs-size-xs)", margin: "6px 0 18px" }}>
                                    Want news and updates? <a href={newsletter.hostedUrl()} target="_blank" rel="noopener" style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)" }}>Join the mailing list</a>.
                                </p>
                                {error && <p role="alert" style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)", margin: "0 0 12px" }}>{error} Please try again, or email us directly.</p>}
                                <button type="submit" disabled={busy} className="cs-btn" style={{ fontWeight: "var(--cs-weight-bold)", border: 0, padding: "14px 30px", letterSpacing: ".02em", opacity: busy ? .6 : 1 }}>{busy ? "Sending…" : "Submit"}</button>
                            </form>
                            )}
                        </div>
                    </div>
                </section>

                {/* map */}
                <section style={{ padding: "0 48px 90px clamp(24px, 14vw, 140px)" }}>
                    <div style={wrap}>
                        <h2 style={{ fontSize: "var(--cs-size-3xl)", letterSpacing: "-.02em", margin: "0 0 16px" }}>Find us</h2>
                        {/* Google's embed can't be restyled from outside, so it is tinted
                            to a clay duotone: greyscale, then cream multiplied over the
                            lights and oxblood screened over the darks. The layers ignore
                            the pointer, so the map still pans and zooms. */}
                        <div className="cs-map" style={{ borderRadius: "var(--cs-radius-card)", overflow: "hidden", border: "1px solid var(--cs-oxblood-a18)", boxShadow: "0 12px 30px var(--cs-shadow-a10)" }}>
                            <iframe
                                title="Clay Space — 275 Calyer Street, Greenpoint, Brooklyn"
                                src="https://maps.google.com/maps?q=275%20Calyer%20Street%2C%20Brooklyn%2C%20NY%2011222&z=16&output=embed"
                                width="100%"
                                height="440"
                                style={{ border: 0, display: "block" }}
                                loading="lazy"
                                referrerPolicy="no-referrer-when-downgrade"
                                allowFullScreen
                            />
                            <span className="cs-map-tint cs-map-tint-light" aria-hidden="true" />
                            <span className="cs-map-tint cs-map-tint-dark" aria-hidden="true" />
                        </div>
                        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 20px", marginTop: 16 }}>
                            <a href="https://maps.google.com/?q=275+Calyer+Street,+Brooklyn,+NY+11222" target="_blank" rel="noopener noreferrer" className="cs-map-btn">Get directions &rarr;</a>
                            <span style={{ color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", fontSize: "var(--cs-size-xs)" }}>
                                275 Calyer Street, Greenpoint, Brooklyn, NY 11222
                            </span>
                        </div>
                    </div>
                </section>
            </main>

            <ShopModernFooter />
        </>
    );
};

export default ContactMain;
