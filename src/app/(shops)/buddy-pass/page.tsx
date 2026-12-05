import ClayFormMain, { FormData } from '@/components/clayspace/ClayFormMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Buddy Pass Request",
    description: "Clay Space members: request a Buddy Pass to bring a guest to the studio — $35 for a half day, $50 for a full day.",
    robots: { index: false },
};

const data: FormData = {
    kicker: "Members · Guests",
    title: "Buddy Pass request",
    lede: "Members can bring a guest to work alongside them — $35 for a half-day pass or $50 for a full day. Send this before the visit and we'll confirm by email.",
    heroImg: "/assets/img/clayspace/products/product-04.jpg",
    email: "info@clayspacebk.com",
    formKey: "buddyPass",
    steps: [
        { heading: "Request", body: "Tell us who's coming, and when." },
        { heading: "We confirm", body: "We reply by email with the pass and how to pay." },
        { heading: "Visit together", body: "Your guest works with you — they can't be in the studio on their own." },
    ],
    notes: [
        "Buddy Passes are for members only; students can't bring guests.",
        "You're responsible for your guest's conduct and for showing them the studio rules.",
        "A guest who wants work fired pays the outside firing rate.",
    ],
    submitLabel: "Request a Buddy Pass",
    fields: [
        { name: "Member name", label: "Your name (member)", required: true },
        { name: "Member email", label: "Your email", type: "email", required: true },
        { name: "Guest name", label: "Guest's name", required: true },
        { name: "Guest email", label: "Guest's email", type: "email" },
        { name: "Date", label: "Date of visit", required: true, placeholder: "e.g. Saturday, March 14" },
        { name: "Pass", label: "Pass", type: "select", required: true, options: ["Half day — $35", "Full day — $50"] },
        { name: "Notes", label: "Anything we should know?", type: "textarea", wide: true, placeholder: "What your guest plans to work on, experience level…" },
    ],
};

export default function page() { return <ClayFormMain data={data} />; }
