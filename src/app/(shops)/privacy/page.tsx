import ProgramMain, { ProgramData } from '@/components/clayspace/ProgramMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Privacy",
    description: "What Clay Space collects through clayspacebk.com, the services that handle it, and how to reach us about your information.",
};

/* DRAFT for the studio's review — not legal advice. Keep it in step with the
   integrations actually switched on (src/lib/integrations, .env.example):
   turning on GA4 or a new form provider means updating this page. */
const data: ProgramData = {
    kicker: "Policies",
    title: "Privacy",
    lede: "This site doesn't run accounts or take card payments itself. Here's what we collect, who handles it, and how to reach us about it. Last updated December 2026.",
    heroImg: "/assets/img/clayspace/products/product-02.jpg",
    sections: [
        {
            heading: "What you send us",
            body: "When you use a form on this site — contact, membership application, firing inquiry, commissions, Buddy Pass, materials approval, or a shop order request — we receive what you type: usually your name, email, phone if you give it, and your message. We use it to reply and to provide what you asked for. Depending on how the form is set up, it reaches us through a form-handling service or as an email you send from your own mail app.",
        },
        {
            heading: "Bookings, payments and sign-in", tint: true,
            body: "Classes, camps, TryDays, private lessons, parties and gift cards are booked and paid for on Sawyer (hisawyer.com), which keeps your account and payment details under its own privacy policy. Some studio forms, such as instructor applications, run on Typeform. Shop payments, once open online, will be taken by our payment provider's hosted checkout — never on this site.",
        },
        {
            heading: "Mailing list",
            body: "If you join our mailing list, your email address is held by our newsletter provider, EmailOctopus. Every email has an unsubscribe link.",
        },
        {
            heading: "Stored in your browser", tint: true,
            body: "Your cart, and a draft of a membership application in progress, are saved in your own browser (local storage) so they survive a page reload. They aren't sent to us until you submit. Clearing your browser's site data removes them.",
        },
        {
            heading: "Analytics",
            body: "If we measure visits, we use a privacy-friendly, cookieless tool that counts pages viewed without identifying you. We don't sell personal information or use it for advertising.",
        },
        {
            heading: "Your choices", tint: true,
            body: "Ask us what we hold about you, or to correct or delete it, by writing to info@clayspacebk.com. For information held by Sawyer, Typeform or EmailOctopus, you can also contact them directly.",
            cta: { label: "Email the studio", href: "mailto:info@clayspacebk.com" },
        },
    ],
};

export default function page() { return <ProgramMain data={data} />; }
