import ProgramMain, { ProgramData } from '@/components/clayspace/ProgramMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Terms",
    description: "Terms for using clayspacebk.com, booking through Sawyer, shop order requests and gift cards at Clay Space in Greenpoint, Brooklyn.",
};

/* DRAFT for the studio's review — not legal advice. */
const data: ProgramData = {
    kicker: "Policies",
    title: "Terms",
    lede: "The short version: book through Sawyer, follow the studio rules, and talk to us if something goes wrong. Last updated December 2026.",
    heroImg: "/assets/img/clayspace/products/product-11.jpg",
    sections: [
        {
            heading: "Bookings",
            body: "Classes, camps, workshops, private lessons, parties and programs gift cards are sold through Sawyer. Your booking is with Clay Space Ceramic Center and is subject to our cancellation and missed-class policies on the Rules & Policies page, as well as Sawyer's own terms.",
            cta: { label: "Rules & Policies", href: "/rules-policies" },
        },
        {
            heading: "Shop orders", tint: true,
            body: "Until online payment opens, the checkout sends us an order request. Nothing is charged online; we confirm availability by email and you pay at pickup at 275 Calyer Street. Prices and sales tax shown are estimates until we confirm.",
        },
        {
            heading: "Gift cards",
            body: "Programs gift cards apply toward classes, one-time classes, workshops, events and parties — not memberships, materials or firings. Shop + Firings gift cards apply to anything sold in the Clay Space shop. Gift cards are non-refundable.",
        },
        {
            heading: "Memberships", tint: true,
            body: "Membership is by application and tour, with a 3-month minimum term. Members agree to the studio's Community Agreements and Rules & Policies.",
        },
        {
            heading: "In the studio",
            body: "Ceramics involves heat, sharp tools, heavy materials and dust. Follow staff instructions and the studio rules. Kiln firings carry some risk to every piece; we take care, but we can't guarantee that work survives firing.",
        },
        {
            heading: "This website", tint: true,
            body: "Photos, text and artwork on this site belong to Clay Space or the artists who made them — please ask before reusing them. We work to keep schedules, prices and hours accurate, but where they differ, the booking page and what we confirm by email take precedence. These terms are governed by the laws of the State of New York.",
            cta: { label: "Questions? Contact us", href: "/contact" },
        },
    ],
};

export default function page() { return <ProgramMain data={data} />; }
