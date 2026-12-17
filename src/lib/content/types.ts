/* --------------------------------------------------------------------------
   TypeScript mirror of docs/contracts/website-content.schema.json (v1) — the
   published-content snapshot Studio ONE writes and this site reads at build
   time. The JSON Schema is the source of truth and is shared with Studio ONE;
   these types only describe it. Change the schema there first, never here.
   -------------------------------------------------------------------------- */

export interface ContentImage {
    url: string; // https://
    alt: string;
    width: number;
    height: number;
}

export type ClassAudience = "adult" | "kids" | "teen" | "family";
export type ClassCategory = "class" | "workshop" | "camp" | "lesson" | "party" | "tryday";

export interface ContentClass {
    id: string;
    slug: string;
    title: string;
    audience: ClassAudience;
    category?: ClassCategory;
    summary: string;
    body?: string;
    /** Display text only, e.g. "$420 / 6 weeks". Never used for charging. */
    priceLabel?: string;
    durationLabel?: string;
    /** Sawyer link. Bookings never go through the site cart. */
    bookingUrl?: string;
    image?: ContentImage;
    order: number;
}

export interface ContentEvent {
    id: string;
    slug: string;
    title: string;
    startsAt: string; // ISO date-time
    endsAt?: string;
    location?: string;
    summary: string;
    body?: string;
    ticketUrl?: string;
    image?: ContentImage;
}

export interface ContentPerson {
    id: string;
    name: string;
    role: string;
    bio?: string;
    photo?: ContentImage;
    order: number;
}

export interface ContentNavItem {
    id: string;
    label: string;
    href: string;
    order: number;
    children?: ContentNavItem[];
}

export interface ContentPageCopy {
    path: string;
    blocks: Record<string, string>;
}

export interface ContentSnapshot {
    schemaVersion: 1;
    snapshotId: string;
    publishedAt: string;
    publishedBy: string;
    classes: ContentClass[];
    events: ContentEvent[];
    team: ContentPerson[];
    nav: ContentNavItem[];
    pages: ContentPageCopy[];
}
