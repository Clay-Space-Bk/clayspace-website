/* --------------------------------------------------------------------------
   Built-in classes, workshops and camps — the content the site rendered
   before Studio ONE could publish it, moved here from the page files. This is
   the fallback: with no snapshot (or an invalid one) these render unchanged.

   Pages select from this list (or a published snapshot) by `audience` +
   `category`, sorted by `order` — never by array position:
     /classes               adult · class      ("#book" → the Sawyer schedule)
     /classes "Try it first" adult · tryday
     /workshops             adult · workshop
     /clay-camp             kids  · camp       ("#book" → the Sawyer schedule)
     /after-school-program  kids  · class

   Card mapping (src/lib/content/select.ts): summary → the grey line under the
   title, body → the hover detail, priceLabel → the orange price, bookingUrl →
   the button. Booking links stay on Sawyer; a class never goes in the cart.
   -------------------------------------------------------------------------- */

import { sawyerUrl } from "@/lib/integrations";
import type { ClassAudience, ClassCategory, ContentClass } from "../types";

type Row = [slug: string, title: string, summary: string, priceLabel: string, extra?: Partial<ContentClass>];

const rows = (audience: ClassAudience, category: ClassCategory, base: Partial<ContentClass>, list: Row[]): ContentClass[] =>
    list.map(([slug, title, summary, priceLabel, extra], i) => ({
        id: slug, slug, title, audience, category, summary, priceLabel,
        ...base, ...extra,
        order: (i + 1) * 10,
    }));

const storefront = sawyerUrl.storefront();

export const builtinClasses: ContentClass[] = [
    // /classes — the semester. No bookingUrl: the button scrolls to the embed (#book).
    ...rows("adult", "class", {}, [
        ["exploring-ceramic-techniques", "Exploring Ceramic Techniques", "Foundation · Beginner", "$760"],
        ["center-and-throw", "Center & Throw", "Wheel · Beginner–Intermediate", "$760"],
        ["wheel-throwing-and-handbuilding-for-all", "Wheel Throwing & Handbuilding for All", "Beginner–Intermediate", "$760"],
        ["leveling-up-handbuilding", "Leveling Up Handbuilding", "Intermediate–Advanced", "$760"],
        ["coil-and-slab", "Coil & Slab", "Handbuilding · Beginner–Intermediate", "$760"],
        ["handbuilding-tableware", "Handbuilding Tableware", "Beginner–Intermediate", "$760"],
        ["next-level", "Next Level", "Wheel · Intermediate–Advanced", "$760"],
        ["independent-study-ceramics", "Independent Study Ceramics", "Intermediate–Advanced · prerequisite", "$900"],
    ]),

    // /classes "Try it first"
    ...rows("adult", "tryday", { bookingUrl: sawyerUrl.appointment("tryNight") }, [
        ["wheel-throwing-trynight", "Wheel Throwing TryNight", "2 hours · all levels", "$90"],
        ["handbuilding-trynight", "Handbuilding TryNight", "2 hours · all levels", "$90"],
    ]),

    // /workshops
    ...rows("adult", "workshop", { bookingUrl: storefront }, [
        ["ready-for-retail-ceramics-edition", "Ready for Retail — Ceramics Edition", "with Perri Salka, The WonderMart · Jun 12", "$185"],
        ["small-batch-production", "Small Batch Production: Design to Sale", "with Joanne Lee, Sunday Studio · Fall 2026", "$225"],
        ["make-your-own-mold", "Make Your Own Mold!", "with Catalina Parra, Base Ceramics · Jun 20–21", "$265"],
        ["mold-making-101", "Mold Making 101", "with Catalina Parra · Fall 2026", "$225"],
        ["slip-casting-for-beginners", "Slip Casting for Beginners", "with Catalina Parra · Fall 2026", "$225"],
        ["on-the-surface", "On the Surface: Decorative Techniques", "with Nina Berinstein · Jul 10–31 (4 weeks)", "$340"],
        ["nerikomi-and-neriage", "Nerikomi & Neriage", "with a/d gayle · Jul 18–19", "$265"],
        ["glaze-chemistry-and-application", "Glaze Chemistry & Application", "with Michael Gundlach · Aug 29–30 + Sep 2", "$295"],
        ["body-mechanics", "Body Mechanics", "with HanaKyle Moranz · dates tba", "$95"],
        ["teapots", "Teapots!", "with Ian Privett", "$185"],
        ["get-a-handle-on-mugs", "Get a Handle on Mugs", "with Barbara Stone", "$150"],
        ["get-lit-lamp-making", "Get Lit: Lamp Making", "with TBD", "$185"],
    ]),

    // /clay-camp — no bookingUrl: the button scrolls to the embed (#book).
    ...rows("kids", "camp", {}, [
        ["camp-city-dwellers", "Session I — City Dwellers", "July 13–16", "$525", { body: "Campers build their world in clay: a city street as a group project, plus their own room or building, neighbourhood animals, figurines and clay cars. They'll also draw the community they'd most like to live in." }],
        ["camp-wearable-clay", "Session II — Wearable Clay", "July 27–31", "$525", { body: "Pushing what clay can be — buttons, pins, wands and fantasy objects, with wire loops embedded for jewellery, keychains and masks. Everyone leaves with fresh clay bling." }],
        ["camp-art-and-archeology", "Session III — Art & Archeology", "August 10–13", "$525", { body: "Ceramic artists in the ancient world. Before plastic, clay made toys, storage vessels and decoration for tombs and temples. Projects include writing stamps, tile decoration, figurines and jars drawn from ancient cultures." }],
        ["camp-art-and-environment", "Session IV — Art & Environment", "August 17–20", "$525", { body: "Clay's relationship with plant life and the earth — coil-pot planters, seed sculptures and plant figurines, plus a field trip to the Newtown Creek Alliance's Kingsland Wildflower space." }],
    ]),

    // /after-school-program
    ...rows("kids", "class", { bookingUrl: storefront }, [
        ["clay-play-mondays", "Clay Play Mondays", "Grades 1–4 (ages 6–9) · Ian Privett", "$650", { body: "No classes Sept 21 and Oct 12." }],
        ["clay-play-tuesdays", "Clay Play Tuesdays", "Grades K–2 (ages 5–7) · Olive Hock", "$650", { body: "No pick-up Nov 3 — election day, remote learning." }],
        ["clay-play-wednesdays", "Clay Play Wednesdays", "Grades 2–5 (ages 7–10) · Jacob Reinstein", "$650", { body: "No classes Nov 11." }],
        ["clay-play-thursdays", "Clay Play Thursdays", "Grades 2–5 (ages 6–9) · Amanda Gale", "$650", { body: "No classes Nov 26 and Dec 24. Early dismissal, no pick-up Nov 5." }],
    ]),
];
