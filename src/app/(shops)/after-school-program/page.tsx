import ProgramMain, { Offering, ProgramData } from '@/components/clayspace/ProgramMain';
import { Metadata } from 'next';
import { classOfferings, getSnapshot, programCopyFrom } from '@/lib/content';

export const metadata: Metadata = {
    title: "Clay Space — Clay Play After School Program",
    description: "Clay Play After School: a fall 2026 handbuilding program for grades K–5, Sept 14 – Dec 17, 3–5pm, nine students per class, with school pick-up.",
};

// Clay Play days (kids · class) come from the published snapshot, or the
// built-in list in src/lib/content/builtin/classes.ts.
const build = (days: Offering[]): ProgramData => ({
    kicker: "For Kids · Fall 2026 Semester",
    title: "Clay Play After School",
    lede: "Clay Play is an inquiry-based handbuilding exploration that emphasises mindful process and experimentation. Our Artist Educators have built a series of rotating lessons to deepen makers' understanding of ceramics and the artistic process. With an emphasis on process over product, the aim is an artistic cohort of confident makers.",
    heroImg: "/assets/img/clayspace/products/product-06.jpg",
    sections: [
        {
            heading: "Fall 2026", sub: "Sept 14 – Dec 17 · 3–5pm · 9 students per class",
            body: "Each day is grouped by age and led by the same Artist Educator all semester. The program requires a full semester commitment.",
            items: days,
        },
        {
            heading: "Pick-up and fees", tint: true,
            body: "School pick-up from local schools is $16 per class. Late pick-up covers up to 30 minutes for $18 per class; after a 15-minute grace period the fee is $15. We follow school closure days and don't offer pick-up on half days — check each day's dates above.",
        },
        {
            heading: "Payment and discounts",
            body: "A payment plan is available, as is a discount for siblings or registering for multiple days. All students follow our Clay Space Community Agreements.",
        },
        {
            heading: "Cancellations",
            body: "Registered for the wrong class? Email us to transfer rather than double-booking, or you'll be charged a 3% change-of-registration fee. For a full refund minus a $50 processing fee, write to us more than 10 days before the first class. Requests within a week of the first class are 50% refundable. No refunds once the session begins, and no make-ups or refunds for missed classes. If a class doesn't fill we may cancel and move students, apply tuition elsewhere, or refund in full.",
            cta: { label: "Email info@clayspacebk.com", href: "mailto:info@clayspacebk.com" },
        },
    ],
});

export default async function page() {
    const snapshot = await getSnapshot();
    const data = build(classOfferings(snapshot, "kids", "class", { ctaLabel: "Enroll" }));
    return <ProgramMain data={programCopyFrom(snapshot, "/after-school-program", data)} />;
}
