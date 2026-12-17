/* --------------------------------------------------------------------------
   Per-page search and social metadata (WBS X3, contract v1.2 pages[].seo).

       export const generateMetadata = () => pageMetadata("/classes");

   The page's built-in title and description live in SEO_PAGES (slots.ts).
   With no `seo` for the path the result is exactly those two fields — the
   page then inherits the root layout's Open Graph and Twitter blocks, as it
   always has. With `seo`, its title / description / image replace the page's
   <title>, description, og:* and twitter:* (the image with its alt text);
   anything it leaves out keeps the built-in value or the site default image.

   Build time only; generateMetadata is prerendered, so the static export is
   unaffected.
   -------------------------------------------------------------------------- */

import type { Metadata } from "next";
import { DEFAULT_SOCIAL_IMAGE, OPEN_GRAPH_BASE, SITE } from "@/lib/site-metadata";
import { getSnapshot } from "./load";
import { seoPage } from "./slots";
import type { ContentSeo, ContentSnapshot } from "./types";

const normalise = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);
const filled = (v: string | undefined) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

/** The published seo block for a path, or undefined. */
export function seoFor(snapshot: ContentSnapshot, path: string): ContentSeo | undefined {
    const want = normalise(path);
    return snapshot.pages.find((p) => normalise(p.path) === want)?.seo;
}

/** Synchronous form, for tests and code that already holds a snapshot. */
export function seoMetadataFrom(snapshot: ContentSnapshot, path: string): Metadata {
    const base = seoPage(path).fallback;
    const seo = seoFor(snapshot, path);
    const title = filled(seo?.title);
    const description = filled(seo?.description);
    if (!title && !description && !seo?.image) return { title: base.title, description: base.description };

    const t = title ?? base.title;
    const d = description ?? base.description;
    const image = seo?.image
        ? { url: seo.image.url, width: seo.image.width, height: seo.image.height, alt: seo.image.alt }
        : DEFAULT_SOCIAL_IMAGE;
    const url = `${SITE}${normalise(path) === "/" ? "/" : `${normalise(path)}/`}`;
    return {
        title: t,
        description: d,
        openGraph: { ...OPEN_GRAPH_BASE, url, title: t, description: d, images: [image] },
        twitter: { card: "summary_large_image", title: t, description: d, images: [{ url: image.url, alt: image.alt }] },
    };
}

/** A page's metadata: built-in, or overridden by the published snapshot's `seo`. */
export async function pageMetadata(path: string): Promise<Metadata> {
    return seoMetadataFrom(await getSnapshot(), path);
}
