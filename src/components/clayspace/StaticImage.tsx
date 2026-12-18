import { getImageProps, type ImageProps } from "next/image";
import { STATIC_SIZES, staticSrcSet, type StaticSlot } from "@/lib/staticImages";

/**
 * next/image with a `srcset`. With `images.unoptimized` (required by the
 * static export) next/image never emits one, and it overwrites any srcSet it
 * is given — so this renders the same <img> next/image would (getImageProps:
 * width, height, decoding, lazy loading, the `color:transparent` style) and
 * adds the responsive copies from src/data/responsive-images.json with the
 * slot's `sizes`. An image without copies renders exactly as next/image.
 * Below-the-fold images stay `loading="lazy"` (next/image's default).
 *
 * A copy's pixel size is rounded (850×566 → 480×320), so its own aspect ratio
 * is a hair off the original's; the box keeps the original's (`aspect-ratio`
 * from width/height) so a phone and a desktop lay out exactly as before.
 */
/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text -- the alt is in `img` (getImageProps) */
export default function StaticImage({ slot, ...props }: ImageProps & { slot: StaticSlot }) {
    const { props: img } = getImageProps(props);
    const src = props.src;
    const srcSet = typeof src === "string" ? staticSrcSet(src) : "src" in src ? staticSrcSet(src) : staticSrcSet(src.default);
    if (!srcSet) return <img {...img} data-nimg="1" />;
    const style = img.width && img.height ? { aspectRatio: `${img.width} / ${img.height}`, ...img.style } : img.style;
    return <img {...img} style={style} srcSet={srcSet} sizes={STATIC_SIZES[slot]} data-nimg="1" />;
}
