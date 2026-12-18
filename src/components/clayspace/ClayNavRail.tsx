"use client";
import useGlobalContext from "@/hooks/useContext";
import Link from "next/link";
import { useEffect, useState } from "react";

import { navIcon as ic } from "./navData";
import { useNav } from "./NavContext";

/* Mobile navigation (under 900px). A taupe strip of icons stays pinned to the
   right edge of every page. It slides out to the full rail, with each icon's
   name and the sub-menus, when:
     - a mouse hovers it (collapses again when the pointer leaves), or
     - it is tapped (the first tap on a collapsed rail only opens it), or
     - the floating logo is tapped.
   Open, it leaves a strip of page on the left; tapping that, Escape or any
   link closes it. The logo hides while it is open, since it would sit on it.
   The page keeps a gutter the width of the strip (clayspace-brand.scss), so
   the strip never covers content. */

interface Props {
    open: boolean;
    onOpen: () => void;
    onClose: () => void;
    onAuth: () => void;
}

const Icon = ({ src }: { src: string }) => (
    // eslint-disable-next-line @next/next/no-img-element -- line-art SVGs, inverted to white for the taupe rail
    <img src={src} alt="" width={30} height={30} className="clay-rail-icon" />
);

const ClayNavRail: React.FC<Props> = ({ open, onOpen, onClose, onAuth }) => {
    const { toggleSearch, toggleCartOffcanvas, cartCount } = useGlobalContext();
    const nav = useNav();
    const [hovered, setHovered] = useState(false);
    const [section, setSection] = useState<string | null>(null);
    const expanded = open || hovered;

    const collapse = () => { setHovered(false); setSection(null); onClose(); };

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") collapse(); };
        document.addEventListener("keydown", onKey);
        // lock the page only when opened by a tap; hovering shouldn't stop scrolling
        document.body.style.overflow = open ? "hidden" : "";
        return () => {
            document.removeEventListener("keydown", onKey);
            document.body.style.overflow = "";
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    // A tap on the collapsed strip opens it instead of following the icon's link.
    const tapToOpen = (e: React.MouseEvent) => {
        if (expanded) return;
        e.preventDefault();
        e.stopPropagation();
        onOpen();
    };

    return (
        <>
            <div className="clay-rail-backdrop" data-open={expanded} onClick={collapse} />

            <nav
                className="clay-nav-rail"
                data-open={expanded}
                aria-label="Main"
                onClickCapture={tapToOpen}
                onPointerEnter={(e) => { if (e.pointerType === "mouse") setHovered(true); }}
                onPointerLeave={(e) => { if (e.pointerType === "mouse") { setHovered(false); setSection(null); } }}
            >
                <ul className="clay-rail-list">
                    <li>
                        <button onClick={() => { collapse(); onAuth(); }} className="clay-rail-link" aria-label="Sign Up / Sign In">
                            <Icon src={ic("login")} />
                            <span className="clay-rail-label">Sign Up / Sign In</span>
                        </button>
                    </li>
                    <li>
                        <button onClick={() => { collapse(); toggleSearch(); }} className="clay-rail-link" aria-label="Search">
                            <Icon src={ic("search")} />
                            <span className="clay-rail-label">Search</span>
                        </button>
                    </li>
                    <li>
                        <Link href="/" onClick={collapse} className="clay-rail-link" aria-label="Home">
                            <Icon src={ic("home")} />
                            <span className="clay-rail-label">Home</span>
                        </Link>
                    </li>

                    <li aria-hidden className="clay-rail-gap" />

                    {nav.map((item) => (
                        <li key={item.label}>
                            {item.children?.length ? (
                                <>
                                    <button
                                        onClick={() => setSection(section === item.label ? null : item.label)}
                                        aria-expanded={expanded && section === item.label}
                                        aria-label={item.label}
                                        className="clay-rail-link"
                                    >
                                        <Icon src={item.icon} />
                                        <span className="clay-rail-label" style={{ marginRight: "auto" }}>{item.label}</span>
                                        <span className="clay-rail-label clay-rail-chevron" data-open={section === item.label}>›</span>
                                    </button>
                                    <ul className="clay-rail-sublist" data-open={expanded && section === item.label}>
                                        {item.children.map((c) => (
                                            <li key={c.label}>
                                                <Link href={c.href} onClick={collapse} className="clay-rail-sub" tabIndex={expanded ? undefined : -1}>{c.label}</Link>
                                            </li>
                                        ))}
                                    </ul>
                                </>
                            ) : (
                                <Link href={item.href!} onClick={collapse} className="clay-rail-link" aria-label={item.label}>
                                    <Icon src={item.icon} />
                                    <span className="clay-rail-label">{item.label}</span>
                                </Link>
                            )}
                        </li>
                    ))}
                </ul>

                {/* Shopping Cart — pinned at the bottom in a lighter strip */}
                <button onClick={() => { collapse(); toggleCartOffcanvas(); }} className="clay-rail-link clay-rail-cart" aria-label={`Shopping Cart, ${cartCount} items`}>
                    <span style={{ position: "relative", lineHeight: 0, flex: "none" }}>
                        <Icon src={ic("cart")} />
                        {cartCount > 0 && <span className="clay-rail-badge clay-rail-badge-dot">{cartCount}</span>}
                    </span>
                    <span className="clay-rail-label" style={{ marginRight: "auto" }}>Shopping Cart</span>
                    <span className="clay-rail-label clay-rail-badge">{cartCount}</span>
                </button>
            </nav>

            <style dangerouslySetInnerHTML={{ __html: CSS }} />
        </>
    );
};

const CSS = `
.clay-nav-rail{position:fixed;top:0;right:0;height:100%;z-index:999;box-sizing:border-box;
  width:var(--clay-rail-w);background:var(--cs-taupe);color:#fff;overflow:hidden;
  display:flex;flex-direction:column;padding-top:22px;
  transition:width .42s cubic-bezier(.2,.7,.2,1),box-shadow .42s ease}
.clay-nav-rail[data-open="true"]{width:min(calc(100vw - 48px),460px);box-shadow:-16px 0 50px var(--cs-shadow-a30)}
body:has(.clay-nav-rail[data-open="true"]) .clay-logo-mobile{opacity:0;pointer-events:none}
.clay-logo-mobile{transition:opacity .2s ease}
.clay-rail-backdrop{position:fixed;inset:0;z-index:998;background:var(--cs-shadow-a45);
  opacity:0;visibility:hidden;transition:opacity .3s ease,visibility .3s ease}
.clay-rail-backdrop[data-open="true"]{opacity:1;visibility:visible}
.clay-rail-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px;flex:1;min-height:0;
  overflow-x:hidden;overflow-y:auto;scrollbar-width:none}
.clay-rail-list::-webkit-scrollbar{display:none}
.clay-rail-gap{height:14px}
.clay-rail-link{display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;text-align:left;
  background:none;border:0;cursor:pointer;text-decoration:none;color:#fff;font-family:inherit;font-weight:var(--cs-weight-regular);
  font-size:clamp(1.26rem,3.24vw,1.68rem);/* tokens:allow fluid rail size, scales with the phone */line-height:1.15;letter-spacing:-.02em;white-space:nowrap;
  padding:8px 0 8px calc((var(--clay-rail-w) - 30px) / 2)}
.clay-rail-icon{width:30px;height:30px;flex:none;filter:brightness(0) invert(1)}
.clay-rail-label{opacity:0;transition:opacity .2s ease}
.clay-nav-rail[data-open="true"] .clay-rail-label{opacity:1;transition-delay:.12s}
.clay-rail-chevron{display:inline-block;margin-right:28px;font-size:var(--cs-size-2xl);line-height:1;color:rgba(255,255,255,.6);
  transition:opacity .2s ease,transform .25s ease}
.clay-rail-chevron[data-open="true"]{transform:rotate(90deg)}
.clay-rail-sublist{list-style:none;margin:0;padding:0;overflow:hidden;max-height:0;transition:max-height .32s ease}
.clay-rail-sublist[data-open="true"]{max-height:420px}
.clay-rail-sub{display:block;white-space:nowrap;text-decoration:none;color:rgba(255,255,255,.82);font-weight:var(--cs-weight-regular);
  font-size:var(--cs-size-2xl);letter-spacing:-.01em;padding:5px 0 5px calc((var(--clay-rail-w) - 30px) / 2 + 44px)}
.clay-rail-link:hover,.clay-rail-sub:hover{color:var(--cs-orange-light)}
.clay-rail-cart{flex:none;background:color-mix(in srgb, var(--cs-taupe) 85%, #fff);border-top:1px solid rgba(255,255,255,.14);padding-top:18px;padding-bottom:22px}
.clay-rail-badge{background:var(--cs-orange);color:#fff;min-width:30px;height:30px;display:inline-flex;align-items:center;
  justify-content:center;font-size:var(--cs-size-base);font-weight:var(--cs-weight-bold);padding:0 9px;margin-right:28px;box-sizing:border-box}
.clay-rail-badge-dot{position:absolute;top:-8px;right:-10px;min-width:18px;height:18px;padding:0 4px;margin:0;font-size:var(--cs-size-3xs);
  transition:opacity .2s ease}
.clay-nav-rail[data-open="true"] .clay-rail-badge-dot{opacity:0}
@media (prefers-reduced-motion:reduce){.clay-nav-rail,.clay-rail-label,.clay-rail-sublist{transition:none}}
`;

export default ClayNavRail;
