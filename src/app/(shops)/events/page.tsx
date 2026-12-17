import ProgramMain, { Offering } from '@/components/clayspace/ProgramMain';
import { Metadata } from 'next';
import { eventOffering, getSnapshot, programCopyFrom, programSectionsFrom, upcomingEvents, type ProgramPage } from '@/lib/content';

export const metadata: Metadata = {
    title: "Clay Space — Events",
    description: "Markets, open studios and community events at 275 Calyer: the Great Brooklyn Throw Down, Greenpoint Open Studios and the Members' Holiday Market.",
};

// Dated events come from the published snapshot and render as "Upcoming" —
// only when there are some that have not ended by build time. The recurring
// list below is page copy: it has no dates, and the contract's events need one.
// Section keys are the catalog in src/lib/content/sections.ts ("/events").
const build = (upcoming: Offering[]): ProgramPage<"/events"> => ({
    kicker: "Community",
    title: "Events",
    lede: "Markets, open studios, and community happenings at 275 Calyer — from the Great Brooklyn Throw Down to our Annual Members' Holiday Market. Join our mailing list to hear about them first.",
    heroImg: "/assets/img/clayspace/about/about-6.jpg",
    sections: [
        ...(upcoming.length ? [{ key: "upcoming" as const, heading: "Upcoming", items: upcoming }] : []),
        {
            key: "recurring", heading: "Annual & recurring",
            items: [
                { title: "The Great Brooklyn Throw Down", meta: "BCAT · wheel & handbuilding relays", desc: "A family-friendly community competition closing the Brooklyn Ceramic Arts Tour." },
                { title: "Greenpoint Open Studios × BCAT", meta: "Late spring", desc: "30+ Clay Space members open their studios and sell their work." },
                { title: "Members' Holiday Market", meta: "December", desc: "Four rooms, 70+ members — shop local, handmade gifts." },
                { title: "Centered in Equity Residency Show", meta: "Yashar Gallery", desc: "An exhibition of our residency cohort's work." },
                { title: "Shop Small Greenpoint Sidewalk Sales", meta: "Spring & fall", desc: "Pay-what-you-wish ceramics benefiting our camp scholarship & residency funds." },
                { title: "Ready for Retail Workshop", meta: "with Perri Salka of The WonderMart", desc: "Turning your studio practice into a small business." },
            ],
        },
        {
            key: "host", heading: "Host with us", tint: true,
            body: "Clay Space hosts private parties and group events for adults and kids — from bestie nights to birthday parties. For anything else, reach out and we'll help you plan it.",
            cta: { label: "Contact us", href: "/contact" },
        },
    ],
});

export default async function page() {
    const snapshot = await getSnapshot();
    const data = build(upcomingEvents(snapshot).map(eventOffering));
    return <ProgramMain data={programCopyFrom(snapshot, "/events", programSectionsFrom(snapshot, "/events", data))} />;
}
