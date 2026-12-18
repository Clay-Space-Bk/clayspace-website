/* --------------------------------------------------------------------------
   Turning a snapshot into what the pages render. Everything is selected by
   field (audience, category, id), never by array position, and sorted by the
   snapshot's `order`.
   -------------------------------------------------------------------------- */

import type { Offering, OfferingPhoto } from "@/components/clayspace/ProgramMain";
import { TEAM_FALLBACK_GROUP, TEAM_GROUPS, teamMetaFor } from "./builtin/team";
import { encodeImageUrl, imageSrcSet } from "./media";
import type { ClassAudience, ClassCategory, ContentClass, ContentEvent, ContentImage, ContentPerson, ContentSnapshot } from "./types";

/**
 * A snapshot image as a card photo: an <img> with the published alt text, so
 * it has an accessible name (a CSS background has none). Whitespace is
 * percent-encoded; React escapes the rest of the attribute. With v1.3
 * `variants` it also carries `srcSet` (media.ts); the renderer adds the
 * `sizes` for its slot. No variants → no `srcSet` key, so the flight data and
 * HTML are exactly as before.
 */
export const photoOf = (image: ContentImage): OfferingPhoto => {
    const srcSet = imageSrcSet(image);
    return {
        src: encodeImageUrl(image.url),
        alt: image.alt,
        width: image.width,
        height: image.height,
        ...(srcSet ? { srcSet } : {}),
    };
};

const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order;

/**
 * Scheduled publishing (v1.2): an item with `visibleFrom` later than `now`
 * (the build) is left out. The site rebuilds daily (.github/workflows/
 * daily-rebuild.yml), so it appears with the first build after that time.
 * An unparseable time cannot pass the contract; if one did, it stays hidden.
 */
export function isVisible(item: { visibleFrom?: string }, now: Date = new Date()): boolean {
    if (item.visibleFrom === undefined) return true;
    const t = Date.parse(item.visibleFrom);
    return Number.isFinite(t) && t <= now.getTime();
}

/** Classes for one page section, in `order`. */
export function classesFor(snapshot: ContentSnapshot, audience: ClassAudience, category: ClassCategory, now: Date = new Date()): ContentClass[] {
    return snapshot.classes.filter((c) => c.audience === audience && c.category === category && isVisible(c, now)).sort(byOrder);
}

/**
 * A class as a ProgramMain card. `defaultHref` is where the button goes when
 * the class has no bookingUrl — "#book" on pages with a Sawyer schedule embed.
 */
export function classOffering(c: ContentClass, opts: { ctaLabel: string; defaultHref?: string }): Offering {
    const href = c.bookingUrl ?? opts.defaultHref;
    return {
        title: c.title,
        meta: [c.summary, c.durationLabel].filter(Boolean).join(" · "),
        ...(c.priceLabel ? { price: c.priceLabel } : {}),
        ...(c.body ? { desc: c.body } : {}),
        ...(href ? { href, ctaLabel: opts.ctaLabel } : {}),
        ...(c.image ? { photo: photoOf(c.image) } : {}),
    };
}

export const classOfferings = (
    snapshot: ContentSnapshot, audience: ClassAudience, category: ClassCategory,
    opts: { ctaLabel: string; defaultHref?: string },
): Offering[] => classesFor(snapshot, audience, category).map((c) => classOffering(c, opts));

const TZ = "America/New_York";

/** "Sat, Dec 20 · 6:00 PM" in studio time. A non-blank whenLabel (v1.1) replaces it on the card. */
export function eventWhen(e: ContentEvent): string {
    const d = new Date(e.startsAt);
    const day = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric" }).format(d);
    const time = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(d);
    return `${day} · ${time}`;
}

/** Events that have not ended as of `now` (the build), soonest first. */
export function upcomingEvents(snapshot: ContentSnapshot, now: Date = new Date()): ContentEvent[] {
    const t = now.getTime();
    return snapshot.events
        .filter((e) => new Date(e.endsAt ?? e.startsAt).getTime() >= t && isVisible(e, now))
        .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
}

export function eventOffering(e: ContentEvent): Offering {
    return {
        title: e.title,
        meta: [e.whenLabel?.trim() || eventWhen(e), e.location].filter(Boolean).join(" · "),
        desc: e.summary,
        ...(e.ticketUrl ? { href: e.ticketUrl, ctaLabel: "Tickets" } : {}),
        ...(e.image ? { photo: photoOf(e.image) } : {}),
        ...(e.body?.trim() ? { more: e.body } : {}),
    };
}

/** A published person's photo and bio. Only present when the snapshot has either. */
export interface TeamExtra { photo?: OfferingPhoto; bio?: string }
/**
 * [name, pronouns, role, extra?] — the row shape TeamMain and AboutMain render.
 * The fourth element is left off entirely when there is no photo or bio, so a
 * build without them renders (and serializes) exactly as before.
 */
export type TeamRow = [name: string, pronouns: string, role: string, extra?: TeamExtra];
export interface TeamGroup { title: string; people: TeamRow[] }

/** A person's group and pronouns: the snapshot's (v1.1) if given, else teamMetaFor (id, then name). */
export function personGroup(p: ContentPerson): string {
    return p.group?.trim() || teamMetaFor(p)?.group || TEAM_FALLBACK_GROUP;
}
export function personPronouns(p: ContentPerson): string {
    return p.pronouns ?? teamMetaFor(p)?.pronouns ?? "";
}

/**
 * The team in page groups. Group and pronouns come from the snapshot when it
 * has them (v1.1) and from code (teamMetaFor) when it does not. Groups
 * render in TEAM_GROUPS order, then any new group in the order its first
 * person appears, then the trailing "Team" group for people with neither.
 * An empty `pronouns` string is kept: it means "none shown".
 */
export function teamGroups(snapshot: ContentSnapshot, now: Date = new Date()): TeamGroup[] {
    const people = snapshot.team.filter((p) => isVisible(p, now)).sort(byOrder);
    const known: string[] = [...TEAM_GROUPS];
    const added = people.map(personGroup).filter((g) => !known.includes(g) && g !== TEAM_FALLBACK_GROUP);
    const titles = [...new Set([...known, ...added, TEAM_FALLBACK_GROUP])];
    const row = (p: ContentPerson): TeamRow => {
        const extra: TeamExtra = {
            ...(p.photo ? { photo: photoOf(p.photo) } : {}),
            ...(p.bio?.trim() ? { bio: p.bio } : {}),
        };
        return Object.keys(extra).length ? [p.name, personPronouns(p), p.role, extra] : [p.name, personPronouns(p), p.role];
    };
    return titles
        .map((title) => ({ title, people: people.filter((p) => personGroup(p) === title).map(row) }))
        .filter((g) => g.people.length > 0);
}
