import ProgramMain, { Offering } from '@/components/clayspace/ProgramMain';
import { Metadata } from 'next';
import { sawyerUrl } from '@/lib/integrations';
import { classOfferings, getSnapshot, programCopyFrom, programSectionsFrom, type ProgramPage } from '@/lib/content';

export const metadata: Metadata = {
    title: "Clay Space — Semester Classes",
    description: "Fall 2026 semester ceramics classes for adults in Greenpoint: wheel throwing and handbuilding from beginner to advanced, plus TryNights and private lessons.",
};

// Classes come from the published snapshot (or the built-in list in
// src/lib/content/builtin/classes.ts): adult · class and adult · tryday.
// Section keys are the catalog in src/lib/content/sections.ts ("/classes").
const build = (classes: Offering[], tryNights: Offering[]): ProgramPage<"/classes"> => ({
    kicker: "For Adults · Fall 2026 Semester",
    title: "Semester Classes",
    lede: "",
    heroImg: "/assets/img/clayspace/products/product-01.jpg",
    sections: [
        {
            key: "classes",
            items: classes,
        },
        {
            key: "book", id: "book", heading: "Book a class", sub: "Live schedule · registration and payment on Sawyer",
            embed: "adultClasses",
        },
        {
            key: "try", heading: "Try it first", sub: "No semester commitment", tint: true,
            items: [
                ...tryNights,
                // Not a class: a pointer to the kids' Clay Date page, so it stays here.
                { price: "$200", href: "/clay-date", ctaLabel: "Details", title: "ClayDate for Two", meta: "1.5 hours · private" },
            ],
        },
        {
            key: "private", heading: "Private Lessons",
            body: "Two-hour private lessons for 1–5 people — 1-on-1 instruction to support your goals. Great as a family activity, date night, or focused skill-building.",
            items: [
                { title: "1 person", price: "$190" }, { title: "2 people", price: "$275" },
                { title: "3 people", price: "$350" }, { title: "4 people", price: "$450" }, { title: "5 people", price: "$550" },
            ],
            cta: { label: "Request a private lesson", href: sawyerUrl.party("privateEvent") },
        },
        {
            key: "notes", body: "Class fees include clay and glaze. Registered students get 3 hours/week of bench time; firings are 7¢ per cubic inch. Open Mon–Sat 10am–9:30pm, Sun 10am–9pm.",
        },
    ],
});

export default async function page() {
    const snapshot = await getSnapshot();
    const data = build(
        classOfferings(snapshot, "adult", "class", { ctaLabel: "Book", defaultHref: "#book" }),
        classOfferings(snapshot, "adult", "tryday", { ctaLabel: "Book" }),
    );
    return <ProgramMain data={programCopyFrom(snapshot, "/classes", programSectionsFrom(snapshot, "/classes", data))} />;
}
