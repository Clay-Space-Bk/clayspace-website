import ProgramMain from '@/components/clayspace/ProgramMain';
import { getSnapshot, pageMetadata, programCopyFrom, programSectionsFrom, type ProgramPage } from '@/lib/content';

// Title and description: SEO_PAGES in src/lib/content/slots.ts; a published
// pages[].seo overrides them (src/lib/content/seo.ts).
export const generateMetadata = () => pageMetadata("/membership");

// Section keys are the catalog in src/lib/content/sections.ts ("/membership").
const data: ProgramPage<"/membership"> = {
    kicker: "Membership · 24/7 access",
    title: "Membership",
    lede: "A bench of your own in a fully equipped ceramic centre — four levels, from a shared work-table to a private studio. Every level includes round-the-clock access.",
    heroImg: "/assets/img/clayspace/studio/studio-two-potters-throwing.jpg",
    sections: [
        {
            key: "levels", heading: "Levels & pricing", sub: "Monthly + tax · all levels include 24/7 access",
            items: [
                {
                    title: "Communal", meta: "work-table", price: "$210 – $255 / mo",
                    href: "/membership/apply",
                    desc: "Shared wheels, two large communal handbuilding tables, all equipment. One or two shelves of storage.",
                },
                {
                    title: "Semi-Private", meta: "work-space", price: "$310 – $380 / mo",
                    href: "/membership/apply",
                    desc: "Your own table and pegboard divider, storage beneath, wall or side shelving. Bulk clay orders and your own kiln bookings.",
                },
                {
                    title: "Annex", meta: "work-annex", price: "$365 – $525 / mo",
                    href: "/membership/apply",
                    desc: "700 sq ft ground-floor studio across the street, shared with 12 members. Its own kilns, slab roller, extruder and four wheels, plus full access to the Center.",
                },
                {
                    title: "Private", meta: "work-studio", price: "$485 – $650 / mo",
                    href: "/membership/apply",
                    desc: "A designated table, pegboard divider, under-table storage and a large private shelving unit alongside. Built for production potters and large work.",
                },
            ],
        },
        // Every level in full: the workstation and storage each one comes
        // with. Dimensions are width x depth x height.
        {
            key: "communal", heading: "Communal · work-table", sub: "Monthly + tax", tint: true,
            body: "Shared use of the two large communal handbuilding tables in the Members' Area and the 10 communal wheels, plus the classrooms when classes aren't in session.",
            items: [
                { title: "Work-Table 01", meta: "One 18″ d × 36″ w × 16″ h storage shelf", price: "$210 / mo" },
                { title: "Work-Table 02", meta: "Two 18″ d × 36″ w × 16″ h storage shelves", price: "$255 / mo" },
            ],
        },
        {
            key: "semi-private", heading: "Semi-Private · work-space", sub: "Monthly + tax · confirm your spot number before registering",
            items: [
                { title: "Work-Space 01", meta: "36″ w × 30″ d × 36″ h workstation", desc: "Single shelf below the table (36″ w × 18″ d).", price: "$310 / mo" },
                { title: "Work-Space 02", meta: "36″ w × 30″ d × 36″ h workstation", desc: "Single shelf below the table (36″ w × 18″ d) and adjustable front wall shelving (36″ w × 12″ d).", price: "$350 / mo" },
                { title: "Work-Space 03", meta: "48″ w × 30″ d × 36″ h workstation", desc: "Single shelf below the table (48″ w × 18″ d).", price: "$335 / mo" },
                { title: "Work-Space 04", meta: "48″ w × 30″ d × 36″ h workstation", desc: "Single shelf below the table (48″ w × 18″ d) and adjustable front (48″ w × 12″ d) or side (36″ w × 12″ d) wall shelving.", price: "$380 / mo" },
            ],
        },
        {
            key: "annex", heading: "Annex · work-annex", sub: "Monthly + tax · confirm your spot number before registering", tint: true,
            body: "Room to spread out, produce, and store your work and inventory — with full access to Clay Space Ceramic Center, all its amenities and equipment, and our events.",
            items: [
                { title: "Work-Annex 01 · Semi-Private", meta: "42″ w × 30″ d × 36″ h workstation", desc: "Adjustable front wall shelving (42″ w × 8″ d).", price: "$365 / mo" },
                { title: "Work-Annex 02 · Semi-Private", meta: "48″ w × 30″ d × 36″ h workstation", desc: "Adjustable front wall shelving (48″ w × 8″ d).", price: "$385 / mo" },
                { title: "Work-Annex 03 · Semi-Private", meta: "60″ w × 30″ d × 36″ h workstation", desc: "Adjustable front wall shelving (60″ w × 12″ d).", price: "$425 / mo" },
                { title: "Work-Annex 01 · Private", meta: "48″ w × 30″ d × 36″ h workstation", desc: "Under-table shelving, a private 6-shelf unit (36–48″ w × 12–24″ d × 7″ h) and adjustable front wall shelves (48″ w × 8″ d).", price: "$525 / mo" },
            ],
        },
        {
            key: "private", heading: "Private · work-studio", sub: "Monthly + tax · confirm your spot number before registering",
            items: [
                { title: "Work-Studio 01", meta: "48″ w × 30″ d × 36″ h workstation", desc: "A private 6-shelf unit (48″ w × 18″ d × 7″ h).", price: "$485 / mo" },
                { title: "Work-Studio 02", meta: "48″ w × 30″ d × 36″ h workstation", desc: "A private 6-shelf unit (48″ w × 18″ d × 7″ h) and adjustable front wall shelves (48″ w × 12″ d).", price: "$520 / mo" },
                { title: "Work-Studio 03", meta: "60″ w × 30″ d × 36″ h workstation", desc: "A private 6-shelf unit (48″ w × 18″ d × 7″ h).", price: "$560 / mo" },
                { title: "Work-Studio 04", meta: "60″ w × 30″ d × 36″ h workstation", desc: "Four adjustable front wall shelves (60″ w × 12″ d).", price: "$650 / mo" },
            ],
        },
        {
            key: "includes", heading: "Every level includes", tint: true,
            items: [
                { title: "24/7 access", meta: "Members' work areas and equipment, any hour" },
                { title: "Private entrance", meta: "And a members' kitchenette with fridge and microwave" },
                { title: "Class discounts", meta: "On semester classes and selected workshops" },
                { title: "Events", meta: "Annual Holiday Market and Open Studios" },
            ],
        },
        {
            key: "how", heading: "How it works",
            items: [
                { title: "01 · Apply", meta: "Tell us about your practice and what you need from a studio." },
                { title: "02 · Hear back", meta: "Within 10 days — either an invitation to tour, or the class that gets you ready." },
                { title: "03 · Tour and join", meta: "Visit, meet people, see the space. Once we all agree, you're offered a spot." },
            ],
        },
        {
            key: "apply", heading: "Before you apply", tint: true,
            body: "Member work areas don't include instruction, so membership needs an independent, intermediate-to-advanced grasp of the whole ceramic process — usually more than a year of consistent lessons — and a 3-month minimum commitment. Not there yet? That's common, and our instructors will guide you toward it. Students are first in line as spots open.",
            cta: { label: "Apply for membership", href: "/membership/apply" },
        },
    ],
};

// Copy slots first, while sections still carry their catalog keys (copy.ts),
// then the snapshot's section order (sections.ts).
export default async function page() {
    const snapshot = await getSnapshot();
    return <ProgramMain data={programSectionsFrom(snapshot, "/membership", programCopyFrom(snapshot, "/membership", data))} />;
}
