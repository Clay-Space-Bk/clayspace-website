import ProgramMain, { ProgramData } from '@/components/clayspace/ProgramMain';
import { Metadata } from 'next';
import { sawyerUrl } from '@/lib/integrations';

export const metadata: Metadata = {
    title: "Clay Space — Semester Classes",
    description: "Fall 2026 semester ceramics classes for adults in Greenpoint: wheel throwing and handbuilding from beginner to advanced, plus TryNights and private lessons.",
};

const data: ProgramData = {
    kicker: "For Adults · Fall 2026 Semester",
    title: "Semester Classes",
    lede: "",
    heroImg: "/assets/img/clayspace/products/product-01.jpg",
    sections: [
        {
            items: [
                { price: "$760", href: "#book", ctaLabel: "Book", title: "Exploring Ceramic Techniques", meta: "Foundation · Beginner" },
                { price: "$760", href: "#book", ctaLabel: "Book", title: "Center & Throw", meta: "Wheel · Beginner–Intermediate" },
                { price: "$760", href: "#book", ctaLabel: "Book", title: "Wheel Throwing & Handbuilding for All", meta: "Beginner–Intermediate" },
                { price: "$760", href: "#book", ctaLabel: "Book", title: "Leveling Up Handbuilding", meta: "Intermediate–Advanced" },
                { price: "$760", href: "#book", ctaLabel: "Book", title: "Coil & Slab", meta: "Handbuilding · Beginner–Intermediate" },
                { price: "$760", href: "#book", ctaLabel: "Book", title: "Handbuilding Tableware", meta: "Beginner–Intermediate" },
                { price: "$760", href: "#book", ctaLabel: "Book", title: "Next Level", meta: "Wheel · Intermediate–Advanced" },
                { price: "$900", href: "#book", ctaLabel: "Book", title: "Independent Study Ceramics", meta: "Intermediate–Advanced · prerequisite" },
            ],
        },
        {
            id: "book", heading: "Book a class", sub: "Live schedule · registration and payment on Sawyer",
            embed: "adultClasses",
        },
        {
            heading: "Try it first", sub: "No semester commitment", tint: true,
            items: [
                { price: "$90", href: sawyerUrl.appointment("tryNight"), ctaLabel: "Book", title: "Wheel Throwing TryNight", meta: "2 hours · all levels" },
                { price: "$90", href: sawyerUrl.appointment("tryNight"), ctaLabel: "Book", title: "Handbuilding TryNight", meta: "2 hours · all levels" },
                { price: "$200", href: "/clay-date", ctaLabel: "Details", title: "ClayDate for Two", meta: "1.5 hours · private" },
            ],
        },
        {
            heading: "Private Lessons",
            body: "Two-hour private lessons for 1–5 people — 1-on-1 instruction to support your goals. Great as a family activity, date night, or focused skill-building.",
            items: [
                { title: "1 person", price: "$190" }, { title: "2 people", price: "$275" },
                { title: "3 people", price: "$350" }, { title: "4 people", price: "$450" }, { title: "5 people", price: "$550" },
            ],
            cta: { label: "Request a private lesson", href: sawyerUrl.party("privateEvent") },
        },
        {
            body: "Class fees include clay and glaze. Registered students get 3 hours/week of bench time; firings are 7¢ per cubic inch. Open Mon–Sat 10am–9:30pm, Sun 10am–9pm.",
        },
    ],
};

export default function page() { return <ProgramMain data={data} />; }
