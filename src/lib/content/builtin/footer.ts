/* --------------------------------------------------------------------------
   The built-in footer in contract shape (v1.3 `footer`): four groups whose
   children are the links. ShopModernFooter renders it whenever a snapshot has
   no footer (empty or absent — EMPTY_MEANS_BUILTIN), and resolving it gives
   the footer's markup exactly as it was hand-written before v1.3
   (tests/content/footer.test.ts). It is also in `npm run content:fallback`, so
   Studio ONE's import starts from today's footer.

   A group's `href` is required by the contract but not rendered while the
   group has links: it is where a group with no links points (footer.ts).
   Ids are slugs; Studio ONE's may be UUIDs — nothing here matches by id.
   -------------------------------------------------------------------------- */

import type { ContentNavItem } from "../types";

const links = (items: [label: string, href: string][]): ContentNavItem[] =>
    items.map(([label, href], i) => ({
        id: label.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
        label, href, order: i + 1,
    }));

export const builtinFooter: ContentNavItem[] = [
    { id: "studio", label: "STUDIO", href: "/", order: 1, children: links([
        ["Home", "/"], ["About", "/about"], ["Membership", "/membership"], ["Journal", "/journal"], ["Contact", "/contact"],
    ]) },
    { id: "learn", label: "LEARN", href: "/classes", order: 2, children: links([
        ["Classes", "/classes"], ["Workshops", "/workshops"], ["Classes for Kids", "/camps"], ["Clay Camp", "/clay-camp"], ["Events", "/events"],
    ]) },
    { id: "shop", label: "SHOP", href: "/shop", order: 3, children: links([
        ["Ceramics", "/ceramics"], ["Café", "/cafe"], ["Gift Cards", "/gift-cards"], ["Tools & Clay", "/shop"],
    ]) },
    { id: "help", label: "HELP", href: "/faq", order: 4, children: links([
        ["FAQ", "/faq"], ["Rules & Policies", "/rules-policies"], ["Careers", "/careers"], ["Outside Firing", "/firing-inquiry"],
        ["Commissions", "/commissions"], ["Centered in Equity", "/centered-in-equity"], ["Member Portal", "/member-portal"],
    ]) },
];
