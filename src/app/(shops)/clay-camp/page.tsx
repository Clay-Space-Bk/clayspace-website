import ProgramMain, { Offering, ProgramData } from '@/components/clayspace/ProgramMain';
import { Metadata } from 'next';
import { classOfferings, getSnapshot, programCopyFrom } from '@/lib/content';

export const metadata: Metadata = {
    title: "Clay Space — Clay Camp",
    description: "Clay Camp: one-week summer 2026 ceramics camps for ages 6–12 in Greenpoint, Monday to Thursday 9am–1:30pm, with four themed sessions in July and August.",
};

// Camp sessions (kids · camp) come from the published snapshot, or the
// built-in list in src/lib/content/builtin/classes.ts.
const build = (sessions: Offering[]): ProgramData => ({
    kicker: "For Kids · Summer 2026 · Ages 6–12",
    title: "Clay Camp",
    lede: "One-week ceramic camps that turn imagination into lasting art. Your child will make functional pieces they can keep for years — each week has its own theme, indoor and outdoor activities, small groups by age, and a park visit on the last day, weather permitting.",
    heroImg: "/assets/img/clayspace/products/product-04.jpg",
    sections: [
        {
            heading: "Summer sessions", sub: "Mondays–Thursdays, 9am – 1:30pm",
            items: sessions,
        },
        {
            id: "book", heading: "Book a session", sub: "Live schedule · registration and payment on Sawyer",
            embed: "clayCamp",
        },
        {
            heading: "What to expect", tint: true,
            body: "Children decorate their work with underglazes and everything is finished in clear glaze. While they wait for pieces to be fired, they'll bring home drawings and other artwork. Finished ceramics can be collected two weeks after camp ends.",
        },
        {
            heading: "Siblings and assistance",
            body: "Bring siblings and friends — there's a 10% sibling discount. Tuition assistance is available for summer camp; get in touch and we'll send you the form.",
            cta: { label: "Ask about tuition assistance", href: "/contact" },
        },
    ],
});

export default async function page() {
    const snapshot = await getSnapshot();
    const data = build(classOfferings(snapshot, "kids", "camp", { ctaLabel: "Book", defaultHref: "#book" }));
    return <ProgramMain data={programCopyFrom(snapshot, "/clay-camp", data)} />;
}
