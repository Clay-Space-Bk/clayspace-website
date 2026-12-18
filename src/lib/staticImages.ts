/* --------------------------------------------------------------------------
   Responsive copies of the site's own static images (EVAL Y14, admin-control WBS task 33).

   `npm run images:responsive` (scripts/images/responsive.mjs) writes resized
   copies next to the originals — product-01.jpg → product-01-480w.jpg — and
   records them in src/data/responsive-images.json, keyed by file stem. This
   module turns an image (a static import or a public path) into a `srcset`
   of those copies plus the original, the same way snapshot images get one
   (content/media.ts `imageSrcSet`). An image with no entry gets no srcset,
   so it renders exactly as before.

   `images: { unoptimized: true }` stays: this is plain HTML. Client-safe.
   -------------------------------------------------------------------------- */

import type { StaticImageData } from "next/image";
import manifest from "@/data/responsive-images.json";
import { imageSrcSet } from "@/lib/content/media";

type Entry = { src: string; width: number; height: number; variants: { width: number; src: string }[] };
const MANIFEST = manifest as Record<string, Entry>;

/** "product-01" from "/_next/static/media/product-01.1fnlxwgpg79fi.jpg" or "/assets/…/product-01.jpg". */
export function imageStem(src: string): string {
    const file = src.split(/[?#]/)[0].split("/").pop() ?? "";
    return file.split(".")[0];
}

/** The manifest entry for an image, or undefined. A static import must match the entry's size too. */
export function responsiveEntry(image: string | StaticImageData): Entry | undefined {
    const src = typeof image === "string" ? image : image.src;
    const entry = MANIFEST[imageStem(src)];
    if (!entry) return undefined;
    if (typeof image !== "string" && (image.width !== entry.width || image.height !== entry.height)) return undefined;
    return entry;
}

/** `srcset` for one of the site's static images (its copies plus itself, at its own width), or undefined. */
export function staticSrcSet(image: string | StaticImageData): string | undefined {
    const entry = responsiveEntry(image);
    if (!entry) return undefined;
    const url = typeof image === "string" ? image : image.src;
    return imageSrcSet({ url, width: entry.width, variants: entry.variants.map((v) => ({ url: v.src, width: v.width })) });
}

/**
 * `sizes` for each home-page slot (measured at 390, 768, 1440 and 1920px; see
 * docs/DEVELOPING.md "Responsive images"). Generous on purpose: a sizes that
 * is too large only costs bytes; too small would blur.
 */
export const STATIC_SIZES = {
    /** StartupAgencyVideo: the image runs the full width of the page. */
    fullBleed: "100vw",
    /** StartupAgencyPortfolio: one column on a phone, two to three on wider screens (304–532px). */
    gallery: "(max-width: 767px) 100vw, (max-width: 1199px) 50vw, 33vw",
    /** StartupAgencyAward: hidden on phones; 260–344px wide. */
    workshop: "(max-width: 1199px) 30vw, 344px",
    /** StartupBlogItem: one column on a phone, two on a tablet, 410px on a desktop. */
    news: "(max-width: 767px) 100vw, (max-width: 991px) 50vw, 410px",
    /** The 54px round avatar in the quote. */
    avatar: "54px",
} as const;
export type StaticSlot = keyof typeof STATIC_SIZES;
