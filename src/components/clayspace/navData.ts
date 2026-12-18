// The site's information architecture: seven branches, everything else nested
// underneath. Both the mobile rail (ClayNavRail) and the desktop mega menu
// (ClayMegaMenu) render from this one list, so they cannot drift apart.
//
// A published content snapshot can replace the labels, order and links
// (resolveNav below, fed by src/app/layout.tsx through NavContext). Icons,
// blurbs, images, CTAs and sub-menu groups stay here (matched by id, href or label: resolveNav).

export const navIcon = (name: string) => `/assets/img/ceramic-icons/${name}.svg`;

export type NavSub = { label: string; href: string; group?: string };
export type NavItem = {
    /** Stable key a content snapshot's nav can use to pick up this item's icon and panel (resolveNav also matches by href, then label). */
    id: string;
    label: string;
    href?: string;
    icon: string;
    children?: NavSub[];
    // desktop mega menu only
    blurb?: string;
    cta?: { label: string; href: string };
    image?: { src: string; alt: string };
};

const img = (name: string) => `/assets/img/clayspace/studio/${name}.jpg`;

export const nav: NavItem[] = [
    {
        id: "membership", label: "Membership", icon: navIcon("membership"),
        blurb: "A bench of your own in a fully equipped ceramic center, with round-the-clock access.",
        cta: { label: "See levels & pricing", href: "/membership" },
        image: { src: img("studio-wheel-room-overhead"), alt: "Members throwing on wheels beside shelves of greenware" },
        children: [
            { label: "Levels & Pricing", href: "/membership" },
            { label: "Apply for Membership", href: "/membership/apply" },
            { label: "Amenities & Perks", href: "/about#amenities" },
            { label: "Member Portal", href: "/member-portal" },
        ],
    },
    {
        id: "classes", label: "Classes", icon: navIcon("classes"),
        blurb: "Wheel, handbuilding and glaze classes for adults at every level, from a first TryNight to independent study.",
        cta: { label: "Browse classes", href: "/classes" },
        image: { src: img("studio-throwing-vase"), alt: "A potter throwing a vase on the wheel" },
        children: [
            { label: "Semester Classes", href: "/classes" },
            { label: "TryNight & ClayDate", href: "/classes" },
            { label: "Workshops", href: "/workshops" },
            { label: "Student Portal", href: "/student-portal" },
        ],
    },
    {
        id: "kid-camps", label: "Kid Camps", icon: navIcon("camps"),
        blurb: "After-school Clay Play, summer camps, TryDays and parties for ages 5 and up.",
        cta: { label: "All kids classes", href: "/camps" },
        image: { src: "/assets/img/clayspace/products/product-06.jpg", alt: "An adult and child rolling a clay slab with leaves" },
        children: [
            { label: "All Kids Classes", href: "/camps", group: "Classes" },
            { label: "Clay Play After School", href: "/after-school-program", group: "Classes" },
            { label: "TryDays & Kids Workshops", href: "/trydays", group: "Classes" },
            { label: "Clay Camp", href: "/clay-camp", group: "Camps & parties" },
            { label: "Clay Date", href: "/clay-date", group: "Camps & parties" },
            { label: "Private Lessons & Parties", href: "/private-lessons-events-kids", group: "Camps & parties" },
        ],
    },
    {
        id: "shop", label: "Shop", icon: navIcon("ceramics"),
        blurb: "Clay, tools and finished ceramics, plus gift cards and firing for outside work.",
        cta: { label: "Shop all", href: "/shop" },
        image: { src: img("studio-glaze-tiles"), alt: "Rows of glaze test tiles in every colour" },
        children: [
            { label: "Shop All", href: "/shop" },
            { label: "Ceramics", href: "/ceramics" },
            { label: "Gift Cards", href: "/gift-cards" },
            { label: "Outside Firing", href: "/firing-inquiry" },
            { label: "Commissions", href: "/commissions" },
        ],
    },
    {
        id: "events", label: "Events", icon: navIcon("workshops"),
        blurb: "Open studios, markets, residency shows and community nights at 275 Calyer Street.",
        cta: { label: "See what's on", href: "/events" },
        image: { src: img("studio-wedging-clay"), alt: "Wedging clay at the studio tool wall" },
        children: [
            { label: "Upcoming Events", href: "/events" },
            { label: "Journal", href: "/journal" },
        ],
    },
    {
        id: "cafe", label: "Café", icon: navIcon("cafe"),
        blurb: "Coffee, tea and pastries, right inside the studio at 275 Calyer Street.",
        cta: { label: "See the menu", href: "/cafe" },
        image: { src: "/assets/img/clayspace/products/product-10.jpg", alt: "The Clay Space café" },
        children: [
            { label: "Coffee", href: "/cafe#coffee" },
            { label: "Tea & More", href: "/cafe#tea" },
            { label: "Pastries & Bites", href: "/cafe#bites" },
        ],
    },
    {
        id: "about", label: "About", icon: navIcon("about"),
        blurb: "A communal clay studio since 2006, now in the Greenpoint Industrial Center.",
        cta: { label: "Our story", href: "/about#story" },
        image: { src: img("studio-wheel-room"), alt: "The Clay Space wheel room under tall factory windows" },
        children: [
            { label: "Our Story", href: "/about#story" },
            { label: "Meet the Team", href: "/about#team" },
            { label: "Studio Map", href: "/studio-map" },
            { label: "Services & Firing", href: "/about#services" },
            { label: "Centered in Equity", href: "/centered-in-equity" },
            { label: "FAQ", href: "/about#faq" },
            { label: "Rules & Policies", href: "/rules-policies" },
            { label: "Careers", href: "/careers" },
            { label: "Contact us", href: "/contact" },
        ],
    },
];

/* --------------------------------------------------------------------------
   Published nav (src/lib/content). The snapshot's `nav` decides labels, order
   and links; empty or absent means this file's `nav` as is. Code keeps what a
   snapshot cannot carry: the icon (an unmatched item gets the About icon),
   the mega-menu blurb, CTA and photo, and sub-menu groups.

   Matching a published item to its built-in one (matchBuiltin) never relies
   on the id alone: Studio ONE's ids are database UUIDs. In order —
     1. the id        top level: navData's id; child: slug of the label
     2. the href      normalized (no trailing slash); only if exactly one
                      built-in item has it. Top level compares paths without
                      the #fragment, against the branch's contract href
                      (toContentNav: CTA link, else first child); children
                      compare with the fragment (/about#team ≠ /about#faq)
     3. the label     slugged ("Kid Camps" → kid-camps, "Café" → cafe)
   A top-level item with no children renders as a plain link. Hrefs may end
   in an in-page #fragment (contract v1.1), as the built-in ones do.

   The fallback snapshot's nav is this file's `nav` in contract shape
   (src/lib/content/builtin/nav.ts), and resolving it gives back `nav`
   exactly — same values, same key order — so a build with no snapshot
   renders the same markup either way (tests/content/nav.test.ts).
   -------------------------------------------------------------------------- */

export interface PublishedNavItem { id: string; label: string; href: string; order: number; children?: PublishedNavItem[] }

/** A sub-menu item's id in a published nav: its label, slugged. */
export const navSlug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const byOrder = (a: PublishedNavItem, b: PublishedNavItem) => a.order - b.order;

/** An href for matching: the path without a trailing slash, with or without its #fragment. */
export function navHrefKey(href: string, keepFragment: boolean): string {
    const [path, fragment] = href.trim().split("#", 2);
    const p = path.length > 1 ? path.replace(/\/+$/, "") : path;
    return keepFragment && fragment ? `${p}#${fragment}` : p;
}

/** The built-in item a published one stands for: by id, else a unique href, else the label's slug. */
function matchBuiltin<T>(
    item: PublishedNavItem, candidates: T[] | undefined,
    keys: { id: (b: T) => string; href: (b: T) => string | undefined; label: (b: T) => string },
    keepFragment: boolean,
): T | undefined {
    if (!candidates?.length) return undefined;
    const byId = candidates.find((b) => keys.id(b) === item.id);
    if (byId) return byId;
    const want = navHrefKey(item.href, keepFragment);
    const byHref = candidates.filter((b) => { const h = keys.href(b); return h !== undefined && navHrefKey(h, keepFragment) === want; });
    if (byHref.length === 1) return byHref[0];
    const label = navSlug(item.label);
    return label ? candidates.find((b) => navSlug(keys.label(b)) === label) : undefined;
}

/** A branch's href as toContentNav (builtin/nav.ts) publishes it. */
const branchHref = (n: NavItem) => n.href ?? n.cta?.href ?? n.children?.[0]?.href;

/**
 * The site's nav: the published one (or `builtin` when there is none), minus
 * links into sections the snapshot hides. `hidden` holds "/path#anchor" keys
 * (hiddenAnchors in src/lib/content/sections.ts). A sub-menu item pointing
 * at a hidden section is dropped; a branch CTA or a top-level link pointing
 * at one keeps its page without the #fragment; a branch whose sub-menu
 * empties becomes a plain link to its page. With nothing hidden the result is
 * exactly what it was, so the built-in markup is unchanged.
 */
export function resolveNav(published: PublishedNavItem[] | undefined, builtin: NavItem[] = nav, hidden?: ReadonlySet<string>): NavItem[] {
    const resolved = published?.length ? resolvePublished(published, builtin) : builtin;
    return hidden?.size ? withoutHidden(resolved, hidden) : resolved;
}

const isHidden = (href: string | undefined, hidden: ReadonlySet<string>) =>
    href !== undefined && href.includes("#") && hidden.has(navHrefKey(href, true));
const pageOnly = (href: string) => href.split("#", 1)[0] || "/";

function withoutHidden(items: NavItem[], hidden: ReadonlySet<string>): NavItem[] {
    return items.map((n) => {
        const kept = n.children?.filter((c) => !isHidden(c.href, hidden));
        const cta = n.cta && isHidden(n.cta.href, hidden) ? { ...n.cta, href: pageOnly(n.cta.href) } : n.cta;
        // Every sub-menu link went: the branch becomes a plain link to its page.
        const emptied = kept !== undefined && kept.length === 0;
        const href = emptied ? pageOnly(branchHref(n) ?? "/") : n.href !== undefined && isHidden(n.href, hidden) ? pageOnly(n.href) : n.href;
        // navData's key order, so an untouched item serializes as before.
        return {
            id: n.id,
            label: n.label,
            ...(href !== undefined ? { href } : {}),
            icon: n.icon,
            ...(n.blurb ? { blurb: n.blurb } : {}),
            ...(cta ? { cta } : {}),
            ...(n.image ? { image: n.image } : {}),
            ...(kept && !emptied ? { children: kept } : {}),
        };
    });
}

function resolvePublished(published: PublishedNavItem[], builtin: NavItem[]): NavItem[] {
    return [...published].sort(byOrder).map((item) => {
        const base = matchBuiltin(item, builtin, { id: (n) => n.id, href: branchHref, label: (n) => n.label }, false);
        const children = item.children?.length
            ? [...item.children].sort(byOrder).map((c): NavSub => {
                const match = matchBuiltin(c, base?.children, { id: (b) => navSlug(b.label), href: (b) => b.href, label: (b) => b.label }, true);
                return { label: c.label, href: c.href, ...(match?.group ? { group: match.group } : {}) };
            })
            : undefined;
        // Keys in the order navData's literals use, so the flight data matches too.
        return {
            id: item.id,
            label: item.label,
            ...(children ? {} : { href: item.href }),
            icon: base?.icon ?? navIcon("about"),
            ...(base?.blurb ? { blurb: base.blurb } : {}),
            ...(base?.cta ? { cta: base.cta } : {}),
            ...(base?.image ? { image: base.image } : {}),
            ...(children ? { children } : {}),
        };
    });
}
