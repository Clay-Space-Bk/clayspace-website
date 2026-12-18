/* --------------------------------------------------------------------------
   Footer / secondary navigation (contract v1.3, WBS task 34).

   The snapshot's `footer` is a list of groups (navItem) whose children are
   the links. Empty or absent → the built-in footer (builtin/footer.ts),
   the same EMPTY_MEANS_BUILTIN rule as classes, team and nav.

   The rules are the nav's (navData.ts):
     - groups and links sorted by `order` (ties keep snapshot order);
     - an href is a site path, optionally ending in #fragment (v1.1), or an
       https URL — the contract enforces both; the footer renders a path with
       next/link and an https URL as <a target="_blank" rel="noopener noreferrer">;
     - a link into a section the snapshot hides (hiddenAnchors, sections.ts)
       is dropped, like a nav sub-menu item; a group that loses every link
       that way is dropped too (if none is left, the built-in footer);
     - a group with no children is a heading with one link: itself;
     - deeper children are ignored (the footer is two levels).
   navItem has no visibleFrom, so there is nothing to schedule.

   Client-safe: FooterContext imports BUILTIN_FOOTER for its default.
   -------------------------------------------------------------------------- */

import { builtinFooter } from "./builtin/footer";
import type { ContentNavItem } from "./types";

export interface FooterLink { label: string; href: string; external?: true }
export interface FooterGroup { label: string; links: FooterLink[] }

const byOrder = (a: ContentNavItem, b: ContentNavItem) => a.order - b.order;
const isExternal = (href: string) => /^https:\/\//i.test(href);

/** "/path#frag" with no trailing slash on the path — the key hiddenAnchors uses. */
function anchorKey(href: string): string {
    const [path, fragment] = href.trim().split("#", 2);
    const p = path.length > 1 ? path.replace(/\/+$/, "") : path;
    return fragment ? `${p}#${fragment}` : p;
}

const link = (item: ContentNavItem): FooterLink =>
    isExternal(item.href) ? { label: item.label, href: item.href, external: true } : { label: item.label, href: item.href };

/** False for a link into a section the snapshot hides. */
const visible = (href: string, hidden?: ReadonlySet<string>) =>
    !(hidden?.size && !isExternal(href) && href.includes("#") && hidden.has(anchorKey(href)));

function groupsFrom(items: ContentNavItem[], hidden?: ReadonlySet<string>): FooterGroup[] {
    const out: FooterGroup[] = [];
    for (const group of [...items].sort(byOrder)) {
        const children = group.children?.length ? [...group.children].sort(byOrder) : [group];
        const links = children.filter((c) => visible(c.href, hidden)).map(link);
        if (links.length) out.push({ label: group.label, links });
    }
    return out;
}

/** The built-in footer, resolved. ShopModernFooter's default. */
export const BUILTIN_FOOTER: FooterGroup[] = groupsFrom(builtinFooter);

/**
 * The footer to render: the snapshot's groups when it has any, else the
 * built-in ones — the same array object, so callers can tell (`===`) that
 * nothing was published. `hidden` holds "/path#anchor" keys (hiddenAnchors).
 */
export function resolveFooter(published: ContentNavItem[] | undefined, hidden?: ReadonlySet<string>): FooterGroup[] {
    // builtinFooter itself is what fillEmptyCollections puts in for an empty footer.
    const groups = published?.length && published !== builtinFooter ? groupsFrom(published, hidden) : [];
    // Every published link pointed into a hidden section: a footer with no
    // links is never what anyone meant, so the built-in one stands in.
    if (groups.length) return groups;
    // The built-in object itself unless a hidden section takes one of its links
    // (none of today's do), so the layout can tell nothing was published.
    const touched = hidden?.size && BUILTIN_FOOTER.some((g) => g.links.some((l) => !visible(l.href, hidden)));
    return touched ? groupsFrom(builtinFooter, hidden) : BUILTIN_FOOTER;
}
