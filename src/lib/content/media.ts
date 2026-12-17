/* --------------------------------------------------------------------------
   Responsive snapshot images (contract v1.3, WBS task 33).

   Studio ONE may publish `image.variants` — smaller copies of the same
   picture, each { url, width }. Wherever a snapshot image renders as an
   <img>, the site gives the browser the variants plus the original as a
   `srcset` with width descriptors, and a `sizes` saying how wide the slot is,
   so a phone downloads a 480px copy instead of the full upload.

   `images: { unoptimized: true }` stays: this is plain HTML, no image
   optimizer. No variants → no srcSet and no sizes, so the <img> renders
   exactly as before v1.3.

   Client-safe (no Node imports): ProgramMain and TeamExtras read the
   sizes constants.
   -------------------------------------------------------------------------- */

import type { ContentImage } from "./types";

const pct = (ch: string) => `%${ch.charCodeAt(0).toString(16).padStart(2, "0").toUpperCase()}`;

/** An image URL for `src`: whitespace percent-encoded, the rest left to React's escaping (as before v1.3). */
export const encodeImageUrl = (url: string): string => url.replace(/\s/g, pct);

/**
 * An image URL as a srcset candidate: also a trailing comma percent-encoded,
 * since a srcset parser strips it from the URL (and whitespace splits it).
 */
export const encodeSrcSetUrl = (url: string): string => encodeImageUrl(url).replace(/,+$/, (commas) => commas.replace(/,/g, pct));

const positiveInt = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n > 0;

/**
 * The `srcset` for a snapshot image, or undefined when it has no usable
 * variants (then render `src` alone, as before v1.3).
 *
 * Candidates are the variants plus the original. The original is described
 * by its own `width` when that is known (the contract requires it), else by
 * the largest variant's width — it is never smaller than its copies. One
 * candidate per width (the original wins a tie, then the first variant), in
 * ascending order. Variants without a positive integer width are skipped.
 */
export function imageSrcSet(image: Pick<ContentImage, "url" | "width" | "variants">): string | undefined {
    const variants = (image.variants ?? []).filter((v) => v && typeof v.url === "string" && v.url && positiveInt(v.width));
    if (!variants.length) return undefined;
    const largest = Math.max(...variants.map((v) => v.width));
    const originalWidth = positiveInt(image.width) ? image.width : largest;
    const byWidth = new Map<number, string>([[originalWidth, image.url]]);
    for (const v of variants) if (!byWidth.has(v.width)) byWidth.set(v.width, v.url);
    return [...byWidth.entries()]
        .sort(([a], [b]) => a - b)
        .map(([w, url]) => `${encodeSrcSetUrl(url)} ${w}w`)
        .join(", ");
}

/**
 * `sizes` for each place a snapshot image renders. Keep them in step with the
 * layout they describe; a wrong `sizes` only costs bytes, never breaks a page.
 */
export const IMAGE_SIZES = {
    /**
     * A ProgramMain card tile (classes, workshops, camps, events): a grid of
     * `minmax(230–280px, 1fr)` columns in a container at most 1080px wide —
     * one column on a phone, two on a tablet, three or four on a desktop.
     */
    tile: "(max-width: 600px) 100vw, (max-width: 1100px) 50vw, 360px",
    /** A team photo: a fixed 96×96 square (TeamExtras). */
    teamPhoto: "96px",
} as const;
export type ImageSlot = keyof typeof IMAGE_SIZES;

/** The responsive attributes for an <img>: both or neither, so no-variant output is unchanged. */
export function responsiveAttrs(image: Pick<ContentImage, "url" | "width" | "variants">, slot: ImageSlot): { srcSet?: string; sizes?: string } {
    const srcSet = imageSrcSet(image);
    return srcSet ? { srcSet, sizes: IMAGE_SIZES[slot] } : {};
}
