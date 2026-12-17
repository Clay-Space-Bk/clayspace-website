"use client";
import useGlobalContext from "@/hooks/useContext";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { navIcon, NavSub } from "./navData";
import { useNav } from "./NavContext";

// Desktop navigation (900px and up — the CSS hides it below that, where the
// right rail takes over). Each branch opens a full-width panel on hover, click
// or keyboard focus. The panel hangs from the top of the viewport, under the
// bar, so the bar and logo stay put while it opens.

const CLOSE_DELAY = 160; // ms — lets the pointer cross the gap from bar to panel

const groupLinks = (links: NavSub[]) => {
    const groups: { title?: string; links: NavSub[] }[] = [];
    for (const l of links) {
        const last = groups[groups.length - 1];
        if (last && last.title === l.group) last.links.push(l);
        else groups.push({ title: l.group, links: [l] });
    }
    return groups;
};

interface Props {
    onAuth: () => void;
}

const ClayMegaMenu: React.FC<Props> = ({ onAuth }) => {
    const { toggleSearch, toggleCartOffcanvas, cartCount } = useGlobalContext();
    const nav = useNav();
    const [open, setOpen] = useState<string | null>(null);
    const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const pathname = usePathname();

    const cancelClose = () => {
        if (closeTimer.current) clearTimeout(closeTimer.current);
        closeTimer.current = null;
    };
    const openNow = (label: string) => { cancelClose(); setOpen(label); };
    const closeSoon = () => {
        cancelClose();
        closeTimer.current = setTimeout(() => setOpen(null), CLOSE_DELAY);
    };
    const closeNow = () => { cancelClose(); setOpen(null); };

    // a navigation always closes the panel (syncing to the router, an external system)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    useEffect(() => { closeNow(); }, [pathname]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeNow(); };
        document.addEventListener("keydown", onKey);
        return () => { document.removeEventListener("keydown", onKey); cancelClose(); };
    }, []);

    const active = nav.find((n) => n.label === open && n.children?.length);

    return (
        <div className="clay-mega" onMouseLeave={closeSoon}>
            <nav className="clay-top-nav" aria-label="Main">
                <button type="button" className="clay-top-nav-signin" onMouseEnter={closeSoon}
                    onClick={() => { closeNow(); onAuth(); }}>
                    Sign in
                </button>
                <span className="clay-top-nav-sep" aria-hidden="true" />
                {nav.map((item) => !item.children?.length ? (
                    // a published top-level link with no sub-menu
                    <Link key={item.label} href={item.href ?? "/"} className="clay-top-nav-link"
                        style={{ textDecoration: "none" }} onMouseEnter={closeSoon} onClick={closeNow}>
                        {item.label}
                    </Link>
                ) : (
                    <button
                        key={item.label}
                        type="button"
                        className={`clay-top-nav-link${open === item.label ? " is-open" : ""}`}
                        aria-expanded={open === item.label}
                        aria-controls="clay-mega-panel"
                        onMouseEnter={() => openNow(item.label)}
                        onFocus={() => openNow(item.label)}
                        // click only opens: with a mouse, hover has usually opened it
                        // already, and a toggle would shut it under the pointer.
                        // Escape, the scrim, or leaving the menu closes it.
                        onClick={() => openNow(item.label)}
                    >
                        {item.label}
                        <svg className="clay-top-nav-caret" width="10" height="6" viewBox="0 0 10 6" aria-hidden="true">
                            <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
                        </svg>
                    </button>
                ))}
                <span className="clay-top-nav-sep" aria-hidden="true" />
                <button type="button" className="clay-top-nav-icon" aria-label="Search" onMouseEnter={closeSoon}
                    onClick={() => { closeNow(); toggleSearch(); }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={navIcon("search")} alt="" width={20} height={20} />
                </button>
                <button type="button" className="clay-top-nav-icon" aria-label={`Cart, ${cartCount} items`} onMouseEnter={closeSoon}
                    onClick={() => { closeNow(); toggleCartOffcanvas(); }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={navIcon("cart")} alt="" width={20} height={20} />
                    {cartCount > 0 && <span className="clay-top-nav-count">{cartCount}</span>}
                </button>
            </nav>

            <div
                id="clay-mega-panel"
                className={`clay-mega-panel${active ? " is-open" : ""}`}
                onMouseEnter={cancelClose}
                aria-hidden={!active}
            >
                {active && (
                    <div className="clay-mega-inner">
                        <div className="clay-mega-intro">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img className="clay-mega-icon" src={active.icon} alt="" width={40} height={40} />
                            <h2>{active.label}</h2>
                            {active.blurb && <p>{active.blurb}</p>}
                            {active.cta && (
                                <Link href={active.cta.href} className="clay-mega-cta" onClick={closeNow}>
                                    {active.cta.label} <span aria-hidden="true">&rarr;</span>
                                </Link>
                            )}
                        </div>

                        <div className="clay-mega-links">
                            {groupLinks(active.children ?? []).map((g, i) => (
                                <div key={g.title ?? i} className="clay-mega-group">
                                    {g.title && <h3>{g.title}</h3>}
                                    <ul>
                                        {g.links.map((l) => (
                                            <li key={l.label}>
                                                <Link href={l.href} onClick={closeNow}>{l.label}</Link>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                        </div>

                        {active.image && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img className="clay-mega-photo" src={active.image.src} alt={active.image.alt} />
                        )}
                    </div>
                )}
            </div>
            <div className={`clay-mega-scrim${active ? " is-open" : ""}`} onClick={closeNow} aria-hidden="true" />
        </div>
    );
};

export default ClayMegaMenu;
