/* --------------------------------------------------------------------------
   Built-in nav, in contract shape — navData.ts's `nav` as a published snapshot
   would carry it. navData.ts stays the source; this only translates it, so
   the fallback snapshot (and anything Studio ONE is seeded from) has a full
   nav. resolveNav() turns it straight back into navData's `nav`.

     top-level id    navData's id (picks up icon, blurb, CTA, photo)
     top-level href  required by the contract; navData's branches have none,
                     so it is the branch's CTA link (where its panel leads),
                     else its first child. Not rendered: a branch with
                     children renders as a panel.
     child id        slug of the label (how resolveNav finds its group)
     order           10, 20, 30… in navData's order
   -------------------------------------------------------------------------- */

import { nav, navSlug, type NavItem } from "@/components/clayspace/navData";
import type { ContentNavItem } from "../types";

export function toContentNav(items: NavItem[]): ContentNavItem[] {
    return items.map((item, i) => ({
        id: item.id,
        label: item.label,
        href: item.href ?? item.cta?.href ?? item.children?.[0]?.href ?? "/",
        order: (i + 1) * 10,
        ...(item.children?.length
            ? { children: item.children.map((c, j) => ({ id: navSlug(c.label), label: c.label, href: c.href, order: (j + 1) * 10 })) }
            : {}),
    }));
}

export const builtinNav: ContentNavItem[] = toContentNav(nav);
