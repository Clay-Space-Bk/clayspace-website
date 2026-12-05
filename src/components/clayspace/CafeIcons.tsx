// Café menu icons — one line drawing per item, standing in for photography
// until the café is shot. Drawn on a 64 x 64 grid with a 2px round stroke in
// currentColor, to sit alongside the ceramic nav icons.

import type { ReactNode } from "react";

export type CafeIconName =
    | "drip" | "cortado" | "latte" | "coldbrew" | "mocha"
    | "tea" | "matcha" | "chai" | "hotchocolate"
    | "croissant" | "muffin" | "bananabread" | "cookie" | "bagel";

// steam rising off a hot drink, two wisps
const steam = (x1: number, x2: number, y = 14) => (
    <>
        <path d={`M${x1} ${y}c-2-3 2-5 0-8`} />
        <path d={`M${x2} ${y}c-2-3 2-5 0-8`} />
    </>
);

const icons: Record<CafeIconName, ReactNode> = {
    // pour-over cone dripping into a mug
    drip: (
        <>
            <path d="M18 10h28l-7 14H25Z" />
            <path d="M22 10h20" />
            <path d="M32 27v3" />
            <path d="M18 34h24v14a6 6 0 0 1-6 6H24a6 6 0 0 1-6-6Z" />
            <path d="M42 38h3a5 5 0 0 1 0 10h-3" />
        </>
    ),
    // small tumbler, espresso below, milk above
    cortado: (
        <>
            {steam(29, 35)}
            <path d="M21 20h22l-3 34H24Z" />
            <path d="M22.3 33h19.4" />
            <path d="M23 41h18" />
        </>
    ),
    // wide cup on a saucer, heart poured on top
    latte: (
        <>
            {steam(27, 35, 18)}
            <path d="M12 26h34c0 13-7 20-17 20S12 39 12 26Z" />
            <path d="M46 29h3a5 5 0 0 1 0 10h-5" />
            <path d="M6 51h42" />
            <path d="M29 39l-4-4c-2.5-2.5 1-6 4-3 3-3 6.5.5 4 3Z" />
        </>
    ),
    // tall glass, ice and a straw
    coldbrew: (
        <>
            <path d="M18 14h28l-4 42H22Z" />
            <path d="M41 4l-6 28" />
            <path d="M24 30l7-2 2 7-7 2Z" />
            <path d="M32 40l7 1-1 7-7-1Z" />
            <path d="M19.4 24h25.2" />
        </>
    ),
    // mug topped with whipped cream
    mocha: (
        <>
            <path d="M16 30h28v18a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6Z" />
            <path d="M44 34h3a5 5 0 0 1 0 10h-3" />
            <path d="M16 30c0-4 3-6 7-6 1-4 4-6 7-6s6 2 7 6c4 0 7 2 7 6" />
            <path d="M30 12v2" />
        </>
    ),
    // round teapot with lid, spout and handle
    tea: (
        <>
            <path d="M16 32c0-8 7-12 16-12s16 4 16 12v8c0 6-5 10-11 10H27c-6 0-11-4-11-10Z" />
            <path d="M24 20c0-4 16-4 16 0" />
            <circle cx="32" cy="13" r="2.5" />
            <path d="M16 34l-8-7c-2 7 2 13 8 15" />
            <path d="M48 27c5 0 8 3 8 8s-3 8-8 8" />
        </>
    ),
    // matcha bowl with a bamboo whisk standing in it
    matcha: (
        <>
            <path d="M8 34h48c0 12-10 20-24 20S8 46 8 34Z" />
            <path d="M44 6l-6 14" />
            <path d="M33 20h10l2 14" />
            <path d="M33 20l-3 14" />
            <path d="M36 22l-1 12" />
            <path d="M40 22v12" />
        </>
    ),
    // glass mug, cinnamon stick, star anise
    chai: (
        <>
            <path d="M16 22h24v26a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6Z" />
            <path d="M40 28h4a5 5 0 0 1 0 10h-4" />
            <path d="M30 6l-4 22" />
            <path d="M34 7l-4 22" />
            <path d="M50 8l2 4 4 2-4 2-2 4-2-4-4-2 4-2Z" />
        </>
    ),
    // mug with marshmallows and steam
    hotchocolate: (
        <>
            {steam(25, 33, 13)}
            <path d="M14 28h30v18a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8Z" />
            <path d="M44 32h3a6 6 0 0 1 0 12h-3" />
            <path d="M19 21h7v7h-7Z" />
            <path d="M28 20l7 1-1 7h-6Z" />
            <path d="M36 22h6v6h-6Z" />
        </>
    ),
    // crescent with its rolled ridges
    croissant: (
        <>
            <path d="M6 42c4-15 14-24 26-24s22 9 26 24c-4 1-8-1-11-4-3 4-9 6-15 6s-12-2-15-6c-3 3-7 5-11 4Z" />
            <path d="M20 23l4 17" />
            <path d="M32 18v24" />
            <path d="M44 23l-4 17" />
        </>
    ),
    // domed top, pleated paper case
    muffin: (
        <>
            <path d="M14 32c0-10 8-16 18-16s18 6 18 16Z" />
            <path d="M16 32h32l-4 22H20Z" />
            <path d="M25 32l2 22" />
            <path d="M32 32v22" />
            <path d="M39 32l-2 22" />
            <circle cx="26" cy="25" r="1.6" fill="currentColor" stroke="none" />
            <circle cx="35" cy="22" r="1.6" fill="currentColor" stroke="none" />
            <circle cx="39" cy="27" r="1.6" fill="currentColor" stroke="none" />
        </>
    ),
    // loaf with a split top and one slice cut
    bananabread: (
        <>
            <path d="M8 32c0-8 6-13 14-13h20c8 0 14 5 14 13v18H8Z" />
            <path d="M16 25c6-3 22-3 30 0" />
            <path d="M44 19.5V50" />
            <path d="M50 30v14" />
        </>
    ),
    // round cookie with a bite out of it and chocolate chips
    cookie: (
        <>
            <path d="M42 16.7A20 20 0 1 0 51.7 30.5c-3 1-7-1-7-5-3 0-5-4-2.7-8.8Z" />
            <circle cx="24" cy="30" r="2" fill="currentColor" stroke="none" />
            <circle cx="35" cy="38" r="2" fill="currentColor" stroke="none" />
            <circle cx="25" cy="44" r="2" fill="currentColor" stroke="none" />
            <circle cx="36" cy="27" r="2" fill="currentColor" stroke="none" />
            <circle cx="43" cy="44" r="2" fill="currentColor" stroke="none" />
        </>
    ),
    // ring with a sheen across the top and a few sesame seeds
    bagel: (
        <>
            <ellipse cx="32" cy="36" rx="24" ry="15" />
            <ellipse cx="32" cy="35" rx="7" ry="3.5" />
            <path d="M14 30c4-6 10-8 14-8" />
            <path d="M36 22c5 0 11 2 14 8" />
            <path d="M20 42l2 1" />
            <path d="M42 43l2-1" />
            <path d="M31 46h2" />
        </>
    ),
};

interface Props { name: CafeIconName; size?: number | string; }

const CafeIcon = ({ name, size = "44%" }: Props) => (
    <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
    >
        {icons[name]}
    </svg>
);

export default CafeIcon;
