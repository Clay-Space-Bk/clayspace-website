/* --------------------------------------------------------------------------
   TypeScript mirror of docs/contracts/website-content.schema.json (v1.3) — the
   published-content snapshot Studio ONE writes and this site reads at build
   time. The JSON Schema is the source of truth and is shared with Studio ONE;
   these types only describe it. Change the schema there first, never here.
   -------------------------------------------------------------------------- */

export interface ContentImage {
    url: string; // https://
    alt: string;
    width: number;
    height: number;
    /** v1.3. Smaller copies of the same picture, for srcset (media.ts). At most 8. */
    variants?: ContentImageVariant[];
}

/** v1.3. A resized copy of a ContentImage. */
export interface ContentImageVariant {
    url: string; // https://
    width: number;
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
    /** v1.2. Hidden until this ISO date-time, checked at build (select.ts `isVisible`). */
    visibleFrom?: string;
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
    /** v1.1. Display text for recurring or loosely dated events, e.g. "Every Friday, 7pm"; shown instead of the formatted startsAt, which still sorts and hides past events. */
    whenLabel?: string;
    /** v1.2. Hidden until this ISO date-time, checked at build. */
    visibleFrom?: string;
}

export interface ContentPerson {
    id: string;
    name: string;
    role: string;
    bio?: string;
    photo?: ContentImage;
    order: number;
    /** v1.1. Heading the person is listed under on /team. Absent → TEAM_META (teamMetaFor: id, then name). */
    group?: string;
    /** v1.1. Absent → TEAM_META (teamMetaFor: id, then name). */
    pronouns?: string;
    /** v1.2. Hidden until this ISO date-time, checked at build. */
    visibleFrom?: string;
}

export interface ContentNavItem {
    id: string;
    label: string;
    /** A site path, optionally ending in #fragment (v1.1), or an https URL. */
    href: string;
    order: number;
    children?: ContentNavItem[];
}

/** v1.2. A section the page already renders (catalog: sections.ts), placed and shown or hidden. */
export interface ContentSection {
    key: string;
    visible: boolean;
    order: number;
}

export interface ContentPageCopy {
    path: string;
    blocks: Record<string, string>;
    /** v1.2. Unknown keys are ignored; locked sections cannot be hidden or moved. */
    sections?: ContentSection[];
    /** v1.2. Overrides the page's <title>, description and social image (seo.ts). */
    seo?: ContentSeo;
}

/** v1.2. Per-page search and social metadata. Limits are the contract's. */
export interface ContentSeo {
    title?: string; // ≤ 70
    description?: string; // ≤ 160
    image?: ContentImage;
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
    /** v1.2. Absent means "published". A "preview" snapshot is refused unless CONTENT_ALLOW_PREVIEW=1 (policy.ts). */
    kind?: "published" | "preview";
    /** v1.3. Footer / secondary navigation: groups (navItem) whose children are the links. Empty or absent → the built-in footer (footer.ts). */
    footer?: ContentNavItem[];
}
