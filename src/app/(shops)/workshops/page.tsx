import ProgramMain, { Offering, ProgramData } from '@/components/clayspace/ProgramMain';
import { Metadata } from 'next';
import { classOfferings, getSnapshot, programCopyFrom } from '@/lib/content';

export const metadata: Metadata = {
    title: "Clay Space — Workshops",
    description: "Single-topic ceramics workshops for adults in 2026, led by visiting artists and studio experts: mold-making, slip casting, glaze chemistry and more.",
};

// Workshops (adult · workshop) come from the published snapshot, or the
// built-in list in src/lib/content/builtin/classes.ts.
const build = (workshops: Offering[]): ProgramData => ({
    kicker: "For Adults · 2026",
    title: "Workshops",
    lede: "Focused, single-topic workshops led by visiting artists and studio experts — from mold-making and slip casting to glaze chemistry and surface decoration.",
    heroImg: "/assets/img/clayspace/studio/studio-throwing-vase.jpg",
    sections: [
        {
            heading: "2026 Workshops", sub: "Led by guest facilitators",
            items: workshops,
        },
        {
            heading: "Good to know", tint: true,
            body: "Join our mailing list or follow @clayspace_bk to hear about new workshops first. Cancellation: a full refund minus a $50 processing fee up to 1 week before the first class; no refunds within 48 hours of the start or for no-shows.",
        },
    ],
});

export default async function page() {
    const snapshot = await getSnapshot();
    const data = build(classOfferings(snapshot, "adult", "workshop", { ctaLabel: "Book" }));
    return <ProgramMain data={programCopyFrom(snapshot, "/workshops", data)} />;
}
