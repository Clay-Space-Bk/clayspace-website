"use client";
import ShopModernFooter from "@/layouts/footers/ShopModernFooter";
import ShopModernHeader from "@/layouts/headers/ShopModernHeader";
import CartOffcanvas from "@/components/offcanvas/CartOffcanvas";
import SearchArea from "@/components/search-area/SearchArea";
import useGlobalContext from "@/hooks/useContext";
import Link from "next/link";
import type { SawyerEmbedKey } from "@/lib/integrations";
import { SawyerSchedule } from "./Embeds";
import { useState } from "react";
import { IMAGE_SIZES } from "@/lib/content/media";

export interface Offering {
    title: string; meta?: string; price?: string; desc?: string;
    id?: number; priceNum?: number;
    /** Card links out instead of adding to cart — memberships are applied for, not bought. */
    href?: string;
    ctaLabel?: string;
    /** Card photo; without one the card takes a studio photo from CLASS_IMGS. */
    img?: string;
    /** A published photo (Studio ONE snapshot): rendered as an <img> so its alt text reaches screen readers. Wins over `img`. */
    photo?: OfferingPhoto;
    /** Longer text behind a "Details" disclosure — a published event's body. */
    more?: string;
}
/** `srcSet` (contract v1.3 variants, src/lib/content/media.ts) only when the image has variants; the renderer adds `sizes`. */
export interface OfferingPhoto { src: string; alt: string; width: number; height: number; srcSet?: string }
export interface ProgramSection {
    heading?: string; sub?: string; body?: string; items?: Offering[];
    cta?: { label: string; href: string }; tint?: boolean;
    /** Anchor id, e.g. "book" for an in-page "Book" link. */
    id?: string;
    /** A live Sawyer schedule (booking built in), rendered under the section. */
    embed?: SawyerEmbedKey;
    /** Built-in position of a section the snapshot moved (sections.ts), so its cards keep their studio photos. */
    imgIndex?: number;
}

/** Links out (Sawyer, Typeform) open in a new tab; site links stay in place. */
const isExternal = (href: string) => /^https?:/.test(href);
export interface ProgramData { kicker: string; title: string; lede: string; heroImg: string; sections: ProgramSection[]; buyLabel?: string; }

const wrap: React.CSSProperties = { maxWidth: 1080, margin: 0, padding: 0 };

// Studio photos used as backgrounds for cards that have a Register CTA.
const CLASS_IMGS = [
    "/assets/img/classes/class-wheel.jpg",
    "/assets/img/classes/class-wheels.jpg",
    "/assets/img/classes/class-handbuild.jpg",
    "/assets/img/classes/class-studio.jpg",
    "/assets/img/classes/class-glaze.jpg",
];

/** A published photo filling its card tile; the tile keeps its corners and aspect ratio. */
const TilePhoto = ({ photo }: { photo: OfferingPhoto }) => (
    // eslint-disable-next-line @next/next/no-img-element -- static export, images unoptimized; a snapshot photo is a remote https URL
    <img src={photo.src} {...(photo.srcSet ? { srcSet: photo.srcSet, sizes: IMAGE_SIZES.tile } : {})} alt={photo.alt} width={photo.width} height={photo.height} loading="lazy"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
);

/** The "Details" disclosure for `more`. */
const More = ({ text }: { text: string }) => (
    <details style={{ marginTop: 8 }}>
        <summary style={{ cursor: "pointer", color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-xs)" }}>Details</summary>
        <p style={{ color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", fontSize: "var(--cs-size-xs)", lineHeight: 1.5, margin: "6px 0 0", whiteSpace: "pre-line" }}>{text}</p>
    </details>
);

/**
 * The toggle that shows a class card's description (`.cs-class-detail`)
 * without hover: keyboard and touch users, and anyone who wants it to stay
 * open. The overlay also opens on hover, on focus anywhere in the card, and
 * is always shown on devices that cannot hover (CARD_CSS).
 */
const DetailToggle = ({ open, controls, onToggle }: { open: boolean; controls: string; onToggle: () => void }) => (
    <button type="button" className="cs-class-toggle" aria-expanded={open} aria-controls={controls} onClick={onToggle}
        style={{ background: "none", border: 0, padding: 0, marginTop: 6, cursor: "pointer", font: "inherit", color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-xs)" }}>
        {open ? "Hide details" : "Details"}
    </button>
);

// Class card overlay: hidden until hover, focus inside the card, or the toggle
// (.is-open); always visible where there is no hover (touch screens). Closing
// it with the toggle (.is-closed) keeps it closed under hover and focus too.
const CARD_CSS = ".cs-square{border-radius:var(--cs-radius-interactive) !important}"
    + ".cs-class-card:not(.is-closed):hover .cs-class-detail,.cs-class-card:not(.is-closed):focus-within .cs-class-detail,.cs-class-card.is-open .cs-class-detail{opacity:1 !important;transform:translateY(0) !important}"
    + "@media (hover:none){.cs-class-detail{opacity:1 !important;transform:translateY(0) !important}.cs-class-toggle{display:none}}";

const ProgramMain = ({ data }: { data: ProgramData }) => {
    const { addToCart } = useGlobalContext();
    // Cards the visitor opened (true) or closed (false) with the toggle, by "section-item".
    const [toggled, setToggled] = useState<Readonly<Record<string, boolean>>>({});
    const toggleCard = (id: string) => setToggled((cur) => ({ ...cur, [id]: !cur[id] }));
    const add = (it: Offering) =>
        addToCart({ id: it.id!, title: it.title, price: it.priceNum!, image: data.heroImg, link: "/cart", quantity: 1 });

    return (
        <>
            <CartOffcanvas />
            <SearchArea />
            <ShopModernHeader variantClass="shop-white-header" useWhiteLogo />

            <main style={{ background: "var(--cs-cream)" }}>
                {/* hero */}
                <section style={{ minHeight: "56vh", display: "flex", alignItems: "flex-end",
                    backgroundImage: `linear-gradient(var(--cs-shadow-a30), var(--cs-shadow-a55)), url(${data.heroImg})`,
                    backgroundSize: "cover", backgroundPosition: "center" }}>
                    <div style={{ ...wrap, padding: "0 48px 64px clamp(24px, 14vw, 140px)" }}>
                        <h1 style={{ color: "#fff", fontSize: "var(--cs-size-display-l)", margin: 0, lineHeight: 1.03, letterSpacing: "-.02em" }}>{data.title}</h1>
                    </div>
                </section>

                {/* lede */}
                {data.lede && (
                    <section style={{ padding: "70px 48px 10px clamp(24px, 14vw, 140px)" }}>
                        <div style={{ maxWidth: 820, margin: 0 }}>
                            <p style={{ fontSize: "var(--cs-size-2xl)", lineHeight: 1.6, color: "var(--cs-oxblood)", margin: 0 }}>{data.lede}</p>
                        </div>
                    </section>
                )}

                {/* sections */}
                {data.sections.map((s, i) => (
                    <section key={i} id={s.id} style={{ padding: "44px 48px 44px clamp(24px, 14vw, 140px)", background: s.tint ? "var(--cs-classes-ground)" : "transparent", scrollMarginTop: 100 }}>
                        <div style={wrap}>
                            {s.heading && <h2 style={{ fontSize: "var(--cs-size-heading)", letterSpacing: "-.02em", margin: "0 0 4px" }}>{s.heading}</h2>}
                            {s.sub && <p style={{ color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", fontWeight: "var(--cs-weight-bold)", letterSpacing: ".04em", textTransform: "uppercase", fontSize: "var(--cs-size-xs)", margin: "0 0 22px" }}>{s.sub}</p>}
                            {s.body && <p style={{ color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", fontSize: "var(--cs-size-base)", lineHeight: 1.65, maxWidth: 820, margin: "0 0 18px" }}>{s.body}</p>}
                            {s.items && (
                                // Plain info cards (no photo, no action) can run four across;
                                // photo cards keep the wider minimum so the images stay large.
                                <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(${s.items.every((it) => !it.href && !(it.id && it.priceNum)) ? 230 : 280}px, 1fr))`, gap: 16, marginTop: 6 }}>
                                    {s.items.map((it, j) => {
                                        const hasCta = !!(it.id && it.priceNum);
                                        const img = it.img ?? CLASS_IMGS[(j + (s.imgIndex ?? i)) % CLASS_IMGS.length];

                                        // Same card as the shop, but the action is a link. Price sits
                                        // under the title so the button can name the actual step.
                                        const cardId = `${i}-${j}`;
                                        const detailId = `cs-class-detail-${cardId}`;
                                        const open = toggled[cardId] === true;
                                        const cardClass = cardId in toggled ? `cs-class-card ${open ? "is-open" : "is-closed"}` : "cs-class-card";

                                        if (it.href) {
                                            return (
                                                <div key={j} className={cardClass} style={{ display: "flex", flexDirection: "column" }}>
                                                    <div style={{ position: "relative", aspectRatio: "1 / 1", borderRadius: "var(--cs-radius-card)", ...(it.photo ? {} : { backgroundImage: `url(${img})` }), backgroundSize: "cover", backgroundPosition: "center", marginBottom: 16, overflow: "hidden" }}>
                                                        {it.photo && <TilePhoto photo={it.photo} />}
                                                        {it.desc && (
                                                            <div id={detailId} className="cs-class-detail" style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "13px 16px", background: "var(--cs-shadow-a80)", color: "#fff", fontSize: "var(--cs-size-xs)", fontWeight: "var(--cs-weight-bold)", lineHeight: 1.45, opacity: 0, transform: "translateY(100%)", transition: "opacity .3s ease, transform .3s ease" }}>{it.desc}</div>
                                                        )}
                                                    </div>
                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 14 }}>
                                                        <div>
                                                            <div style={{ fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-xl)", letterSpacing: "-.01em", lineHeight: 1.2 }}>{it.title}</div>
                                                            {it.meta && <div style={{ color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", fontSize: "var(--cs-size-xs)", marginTop: 3 }}>{it.meta}</div>}
                                                            {it.price && <div style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-base)", marginTop: 6 }}>{it.price}</div>}
                                                            {it.desc && <DetailToggle open={open} controls={detailId} onToggle={() => toggleCard(cardId)} />}
                                                            {it.more && <More text={it.more} />}
                                                        </div>
                                                        <Link href={it.href} className="cs-btn cs-square"
                                                            {...(isExternal(it.href) ? { target: "_blank", rel: "noopener" } : {})}
                                                            style={{ flex: "none", fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-sm)", border: "none", padding: "11px 20px", letterSpacing: ".02em", whiteSpace: "nowrap", textDecoration: "none" }}>
                                                            {it.ctaLabel || "Apply"}
                                                        </Link>
                                                    </div>
                                                </div>
                                            );
                                        }

                                        // CTA cards follow the shop layout: image tile (18px card corners;
                                        // the button stays square), then a title-left / price-right row and the CTA.
                                        if (hasCta) {
                                            return (
                                                <div key={j} className={cardClass} style={{ display: "flex", flexDirection: "column" }}>
                                                    <div style={{ position: "relative", aspectRatio: "1 / 1", borderRadius: "var(--cs-radius-card)", ...(it.photo ? {} : { backgroundImage: `url(${img})` }), backgroundSize: "cover", backgroundPosition: "center", marginBottom: 16, overflow: "hidden" }}>
                                                        {it.photo && <TilePhoto photo={it.photo} />}
                                                        {it.meta && (
                                                            <div id={detailId} className="cs-class-detail" style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "13px 16px", background: "var(--cs-shadow-a80)", color: "#fff", fontSize: "var(--cs-size-xs)", fontWeight: "var(--cs-weight-bold)", letterSpacing: ".01em", opacity: 0, transform: "translateY(100%)", transition: "opacity .3s ease, transform .3s ease" }}>{it.meta}</div>
                                                        )}
                                                    </div>
                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14 }}>
                                                        <div>
                                                            <div style={{ fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-xl)", letterSpacing: "-.01em", lineHeight: 1.2 }}>{it.title}</div>
                                                            {it.meta && <DetailToggle open={open} controls={detailId} onToggle={() => toggleCard(cardId)} />}
                                                        </div>
                                                        <button type="button" onClick={() => add(it)} className="cs-btn cs-square"
                                                            style={{ flex: "none", fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-sm)", border: "none", padding: "11px 20px", letterSpacing: ".02em", whiteSpace: "nowrap" }}>
                                                            {it.price || `$${it.priceNum}`}
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        }
                                        return (
                                            <div key={j} style={{ padding: "18px 20px", background: "var(--cs-peach)", borderRadius: "var(--cs-radius-card)", display: "flex", flexDirection: "column" }}>
                                                {it.photo && (
                                                    <div style={{ position: "relative", aspectRatio: `${it.photo.width} / ${it.photo.height}`, borderRadius: "var(--cs-radius-card)", overflow: "hidden", marginBottom: 14 }}>
                                                        <TilePhoto photo={it.photo} />
                                                    </div>
                                                )}
                                                <div style={{ fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-base)", letterSpacing: "-.01em" }}>{it.title}</div>
                                                {it.meta && <div style={{ color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", fontSize: "var(--cs-size-xs)", margin: "3px 0" }}>{it.meta}</div>}
                                                {it.desc && <div style={{ color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", fontSize: "var(--cs-size-xs)", margin: "6px 0 0", lineHeight: 1.5 }}>{it.desc}</div>}
                                                {(it.price || it.priceNum) && <div style={{ color: "var(--cs-orange)", fontWeight: "var(--cs-weight-bold)", fontSize: "var(--cs-size-md)", marginTop: 10 }}>{it.price || `$${it.priceNum}`}</div>}
                                                {it.more && <More text={it.more} />}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                            {s.embed && <div style={{ marginTop: 10 }}><SawyerSchedule widget={s.embed} /></div>}
                            {s.cta && (
                                <div style={{ marginTop: 24 }}>
                                    <Link href={s.cta.href} {...(isExternal(s.cta.href) ? { target: "_blank", rel: "noopener" } : {})} className="cs-btn cs-square" style={{ display: "inline-block", fontWeight: "var(--cs-weight-bold)", padding: "13px 28px", textDecoration: "none", letterSpacing: ".02em" }}>{s.cta.label}</Link>
                                </div>
                            )}
                        </div>
                    </section>
                ))}

                <div style={{ height: 40 }} />
            </main>

            <style dangerouslySetInnerHTML={{ __html: CARD_CSS }} />
            <ShopModernFooter />
        </>
    );
};

export default ProgramMain;
