/* --------------------------------------------------------------------------
   The slot catalog (WBS N4, X3): every piece of page text, and every page's
   search metadata, that a published snapshot can change. Studio ONE offers
   exactly these — `npm run content:slots` prints the catalog as JSON
   (slotCatalog() below) for it to import.

   A copy slot is `pages[].blocks[key]` on `pages[].path`. Blank or absent →
   `fallback`, which is today's text; `npm run check:slots -- out` checks
   that every fallback really is what the built export shows, so this list
   cannot drift from the pages silently. `maxLength` is the editor's limit
   (Studio ONE enforces it; the contract's hard cap is 4000).
   `multiline: true` → "\n" in the value is a line break on the page.
   `sectionKey` names the section (its key in SECTION_PAGES, sections.ts)
   whose body the slot fills, on pages that have a section catalog; `section`
   does the same by built-in heading on ProgramMain pages that do not.
   Applied by programCopyFrom (copy.ts). A slot inside a section that the
   snapshot hides is not shown either.

   Deliberately NOT slots: legal and policy text (cancellations, refunds,
   fees), prices, booking and ticket links. Those stay in code or come from
   classes/events in the snapshot.

   An SEO page accepts `pages[].seo` {title ≤70, description ≤160, image}
   (seo.ts); `fallback` is the page's built-in title and description.

   Client-safe: plain data, no server imports.
   -------------------------------------------------------------------------- */

import { builtinFooter } from "./builtin/footer";
import { IMAGE_SIZES } from "./media";

export interface CopySlot {
    path: string;
    key: string;
    label: string;
    maxLength: number;
    fallback: string;
    multiline?: boolean;
    /** Pages with a section catalog: the SECTION_PAGES key of the section whose body this fills. */
    sectionKey?: string;
    /** ProgramMain pages without a section catalog: the built-in heading of the section whose body this fills. */
    section?: string;
}

export interface SeoPage {
    path: string;
    label: string;
    fallback: { title: string; description: string };
}

const TITLE = 80;
const HEADING = 80;
const LEDE = 700;
const BODY = 900;

export const COPY_SLOTS: readonly CopySlot[] = [
    // Home
    { path: "/", key: "hero.title", label: "Home — hero heading", maxLength: 160, multiline: true,
        fallback: "Clay Space is a ceramic center\noffering memberships, classes\n& community events for all ages\nin Greenpoint, Brooklyn." },
    { path: "/", key: "amenities.body", label: "Home — amenities paragraph", maxLength: 500, multiline: true, sectionKey: "amenities",
        fallback: "Clay Space provides members and students with a fully\nequipped ceramic center filled with natural light and\namazing people — 100% sunlight, no basement vibes.\nA 12-wheel throwing classroom, a handbuilding room, a\nNorthstar extruder and slab roller, and a dedicated 24/7\nmembers work area behind a private entrance." },

    // Classes
    { path: "/classes", key: "hero.title", label: "Classes — hero heading", maxLength: TITLE, fallback: "Semester Classes" },
    { path: "/classes", key: "lede", label: "Classes — intro paragraph (none today; adding one shows it)", maxLength: LEDE, fallback: "" },
    { path: "/classes", key: "privateLessons.body", label: "Classes — Private Lessons intro", maxLength: BODY, sectionKey: "private",
        fallback: "Two-hour private lessons for 1–5 people — 1-on-1 instruction to support your goals. Great as a family activity, date night, or focused skill-building." },

    // Workshops
    { path: "/workshops", key: "hero.title", label: "Workshops — hero heading", maxLength: TITLE, fallback: "Workshops" },
    { path: "/workshops", key: "lede", label: "Workshops — intro paragraph", maxLength: LEDE,
        fallback: "Focused, single-topic workshops led by visiting artists and studio experts — from mold-making and slip casting to glaze chemistry and surface decoration." },

    // Clay Camp
    { path: "/clay-camp", key: "hero.title", label: "Clay Camp — hero heading", maxLength: TITLE, fallback: "Clay Camp" },
    { path: "/clay-camp", key: "lede", label: "Clay Camp — intro paragraph", maxLength: LEDE,
        fallback: "One-week ceramic camps that turn imagination into lasting art. Your child will make functional pieces they can keep for years — each week has its own theme, indoor and outdoor activities, small groups by age, and a park visit on the last day, weather permitting." },
    { path: "/clay-camp", key: "whatToExpect.body", label: "Clay Camp — What to expect", maxLength: BODY, section: "What to expect",
        fallback: "Children decorate their work with underglazes and everything is finished in clear glaze. While they wait for pieces to be fired, they'll bring home drawings and other artwork. Finished ceramics can be collected two weeks after camp ends." },

    // After school
    { path: "/after-school-program", key: "hero.title", label: "After School — hero heading", maxLength: TITLE, fallback: "Clay Play After School" },
    { path: "/after-school-program", key: "lede", label: "After School — intro paragraph", maxLength: LEDE,
        fallback: "Clay Play is an inquiry-based handbuilding exploration that emphasises mindful process and experimentation. Our Artist Educators have built a series of rotating lessons to deepen makers' understanding of ceramics and the artistic process. With an emphasis on process over product, the aim is an artistic cohort of confident makers." },
    { path: "/after-school-program", key: "semester.body", label: "After School — semester intro", maxLength: BODY, section: "Fall 2026",
        fallback: "Each day is grouped by age and led by the same Artist Educator all semester. The program requires a full semester commitment." },

    // Events
    { path: "/events", key: "hero.title", label: "Events — hero heading", maxLength: TITLE, fallback: "Events" },
    { path: "/events", key: "lede", label: "Events — intro paragraph", maxLength: LEDE,
        fallback: "Markets, open studios, and community happenings at 275 Calyer — from the Great Brooklyn Throw Down to our Annual Members' Holiday Market. Join our mailing list to hear about them first." },
    { path: "/events", key: "hostWithUs.body", label: "Events — Host with us", maxLength: BODY, sectionKey: "host",
        fallback: "Clay Space hosts private parties and group events for adults and kids — from bestie nights to birthday parties. For anything else, reach out and we'll help you plan it." },

    // Membership
    { path: "/membership", key: "hero.title", label: "Membership — hero heading", maxLength: TITLE, fallback: "Membership" },
    { path: "/membership", key: "lede", label: "Membership — intro paragraph", maxLength: LEDE,
        fallback: "A bench of your own in a fully equipped ceramic centre — four levels, from a shared work-table to a private studio. Every level includes round-the-clock access." },
    { path: "/membership", key: "beforeYouApply.body", label: "Membership — Before you apply", maxLength: BODY, sectionKey: "apply",
        fallback: "Member work areas don't include instruction, so membership needs an independent, intermediate-to-advanced grasp of the whole ceramic process — usually more than a year of consistent lessons — and a 3-month minimum commitment. Not there yet? That's common, and our instructors will guide you toward it. Students are first in line as spots open." },

    // About
    { path: "/about", key: "hero.title", label: "About — hero heading", maxLength: TITLE, fallback: "About Clay Space" },
    { path: "/about", key: "story.heading", label: "About — story heading", maxLength: HEADING, sectionKey: "story", fallback: "Our seeds take root" },
    { path: "/about", key: "story.body", label: "About — story, first paragraph", maxLength: BODY, sectionKey: "story",
        fallback: "Originally named Clay Space 1205 in GMDC’s Manhattan Avenue building, Clay Space planted its first communal clay studio in 2006. More than fifteen years later, a new location opened with a teaching component — keeping the same shared community values inside a reimagined industrial space." },

    // Team
    { path: "/team", key: "hero.title", label: "Team — hero heading", maxLength: TITLE, fallback: "Meet the Team" },
    { path: "/team", key: "lede", label: "Team — intro paragraph", maxLength: LEDE,
        fallback: "Serving and nurturing a clay community is a team effort. We celebrate everyone who juggles delicate work, moves hundreds of ceramic pieces through each process, and answers a million questions daily — with warmth and a smile." },

    // Café
    { path: "/cafe", key: "hero.title", label: "Café — hero heading", maxLength: TITLE, fallback: "The Clay Space Café" },

    // Contact
    { path: "/contact", key: "hero.title", label: "Contact — hero heading", maxLength: TITLE, fallback: "Contact us" },
    { path: "/contact", key: "visit.heading", label: "Contact — visit heading", maxLength: HEADING, fallback: "Visit the studio" },

    // Shop
    { path: "/shop", key: "hero.title", label: "Shop — heading", maxLength: TITLE, fallback: "Shop" },
    { path: "/shop", key: "lede", label: "Shop — intro line", maxLength: 300,
        fallback: "Clay, tools and finished ceramics from the Clay Space studio in Greenpoint, Brooklyn." },
];

/** The contract's limits for pages[].seo (website-content.schema.json, v1.2). */
export const SEO_LIMITS = { title: 70, description: 160, imageAlt: 300 } as const;

export const SEO_PAGES: readonly SeoPage[] = [
    { path: "/", label: "Home", fallback: { title: "Clay Space — Ceramic Center in Greenpoint, Brooklyn", description: "A ceramic center in Greenpoint offering memberships, classes and community events for clay artists at every level. 275 Calyer Street, Brooklyn." } },
    { path: "/classes", label: "Classes", fallback: { title: "Clay Space — Semester Classes", description: "Fall 2026 semester ceramics classes for adults in Greenpoint: wheel throwing and handbuilding from beginner to advanced, plus TryNights and private lessons." } },
    { path: "/workshops", label: "Workshops", fallback: { title: "Clay Space — Workshops", description: "Single-topic ceramics workshops for adults in 2026, led by visiting artists and studio experts: mold-making, slip casting, glaze chemistry and more." } },
    { path: "/clay-camp", label: "Clay Camp", fallback: { title: "Clay Space — Clay Camp", description: "Clay Camp: one-week summer 2026 ceramics camps for ages 6–12 in Greenpoint, Monday to Thursday 9am–1:30pm, with four themed sessions in July and August." } },
    { path: "/after-school-program", label: "After School", fallback: { title: "Clay Space — Clay Play After School Program", description: "Clay Play After School: a fall 2026 handbuilding program for grades K–5, Sept 14 – Dec 17, 3–5pm, nine students per class, with school pick-up." } },
    { path: "/events", label: "Events", fallback: { title: "Clay Space — Events", description: "Markets, open studios and community events at 275 Calyer: the Great Brooklyn Throw Down, Greenpoint Open Studios and the Members' Holiday Market." } },
    { path: "/membership", label: "Membership", fallback: { title: "Clay Space — Membership", description: "24/7 studio access in Greenpoint, from a shared work-table to a private studio. Four levels, $210–$650 a month." } },
    { path: "/about", label: "About", fallback: { title: "Clay Space — About", description: "Clay Space is a community ceramic center in Greenpoint, Brooklyn, making clay communal since 2006: our story, team, amenities, six kilns, services, residency." } },
    { path: "/team", label: "Team", fallback: { title: "Clay Space — Meet the Team", description: "Meet the Clay Space team: the admin team, instructors, specialty instructors, studio techs and support staff behind our ceramic center in Greenpoint." } },
    { path: "/cafe", label: "Café", fallback: { title: "Clay Space — Café", description: "The Clay Space Café menu: drip coffee, cortados, lattes, cold brew, loose-leaf tea, matcha and chai, plus croissants, muffins, cookies and bagels." } },
    { path: "/contact", label: "Contact", fallback: { title: "Clay Space — Contact", description: "Visit Clay Space at 275 Calyer Street, Greenpoint, Brooklyn, near the Greenpoint Ave G stop. Hours, who to email, and a form to send us a note." } },
    { path: "/shop", label: "Shop", fallback: { title: "Clay Space — Shop", description: "Clay, tools and finished ceramics from the Clay Space studio at 275 Calyer Street in Greenpoint, Brooklyn." } },
];

const normalise = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);

/** The copy slots of one page. */
export const slotsFor = (path: string): CopySlot[] => COPY_SLOTS.filter((s) => s.path === normalise(path));

/** The built-in title and description of an SEO page. Throws on a path that is not in SEO_PAGES. */
export function seoPage(path: string): SeoPage {
    const p = SEO_PAGES.find((s) => s.path === normalise(path));
    if (!p) throw new Error(`${path} is not in SEO_PAGES (src/lib/content/slots.ts)`);
    return p;
}

/**
 * Footer / secondary navigation (contract v1.3 `footer`, footer.ts): the
 * contract's limits and the built-in footer, which Studio ONE starts from.
 */
export const FOOTER_CATALOG = {
    maxGroups: 12,
    labelMaxLength: 40,
    note: "Groups are navItems whose children are the links (two levels; deeper children are ignored). Hrefs: a site path, optionally with #fragment, or an https URL (opens in a new tab). A link into a hidden section is dropped. Empty or absent means the built-in footer below.",
    builtin: builtinFooter,
} as const;

/**
 * Responsive images (contract v1.3 `image.variants`, media.ts): what the site
 * does with variants, and the widths worth producing on upload — the slots
 * are at most ~360 CSS px (tiles) and 96px (team), up to 100vw on a phone,
 * so these cover 1x–3x screens without exceeding a typical upload.
 */
export const IMAGE_CATALOG = {
    maxVariants: 8,
    suggestedWidths: [320, 640, 960, 1280],
    sizes: IMAGE_SIZES,
    note: "Variants are the same picture resized (https). The site emits srcset from the variants plus the original (described by its width) and the slot's sizes; no variants renders src alone.",
} as const;

/** What `npm run content:slots` prints, for Studio ONE. */
export function slotCatalog() {
    return {
        catalogVersion: 1,
        contract: "docs/contracts/website-content.schema.json v1.3",
        copy: COPY_SLOTS.map(({ path, key, label, maxLength, fallback, multiline, sectionKey }) => ({ path, key, label, maxLength, fallback, ...(multiline ? { multiline } : {}), ...(sectionKey ? { section: sectionKey } : {}) })),
        seo: { limits: SEO_LIMITS, pages: SEO_PAGES },
        footer: FOOTER_CATALOG,
        images: IMAGE_CATALOG,
    };
}
