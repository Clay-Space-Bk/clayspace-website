import { Fragment, type ReactNode } from "react";
import { builtinKeys, type SectionKey, type SectionPath } from "@/lib/content/sections";

/**
 * Renders a page's sections in the order the server worked out from the
 * snapshot (sectionOrder in src/lib/content/sections.ts). `order` undefined —
 * no snapshot, or nothing to change — renders the built-in order. Fragments
 * add no markup, so the HTML is exactly what inline siblings would produce.
 *
 * `sections` is typed against the catalog: a key missing from it, or one the
 * catalog does not list, fails to compile.
 */
export default function Sections<P extends SectionPath>({ page, sections, order }: {
    page: P;
    sections: Record<SectionKey<P>, ReactNode>;
    order?: readonly SectionKey<P>[];
}) {
    return (order ?? builtinKeys(page)).map((key) => <Fragment key={key}>{sections[key]}</Fragment>);
}
