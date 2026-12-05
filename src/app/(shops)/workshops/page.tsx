import ProgramMain, { ProgramData } from '@/components/clayspace/ProgramMain';
import { Metadata } from 'next';
import { sawyerUrl } from '@/lib/integrations';

export const metadata: Metadata = {
    title: "Clay Space — Workshops",
    description: "Single-topic ceramics workshops for adults in 2026, led by visiting artists and studio experts: mold-making, slip casting, glaze chemistry and more.",
};

const data: ProgramData = {
    kicker: "For Adults · 2026",
    title: "Workshops",
    lede: "Focused, single-topic workshops led by visiting artists and studio experts — from mold-making and slip casting to glaze chemistry and surface decoration.",
    heroImg: "/assets/img/clayspace/studio/studio-throwing-vase.jpg",
    sections: [
        {
            heading: "2026 Workshops", sub: "Led by guest facilitators",
            items: [
                { price: "$185", href: sawyerUrl.storefront(), ctaLabel: "Book", title: "Ready for Retail — Ceramics Edition", meta: "with Perri Salka, The WonderMart · Jun 12" },
                { price: "$225", href: sawyerUrl.storefront(), ctaLabel: "Book", title: "Small Batch Production: Design to Sale", meta: "with Joanne Lee, Sunday Studio · Fall 2026" },
                { price: "$265", href: sawyerUrl.storefront(), ctaLabel: "Book", title: "Make Your Own Mold!", meta: "with Catalina Parra, Base Ceramics · Jun 20–21" },
                { price: "$225", href: sawyerUrl.storefront(), ctaLabel: "Book", title: "Mold Making 101", meta: "with Catalina Parra · Fall 2026" },
                { price: "$225", href: sawyerUrl.storefront(), ctaLabel: "Book", title: "Slip Casting for Beginners", meta: "with Catalina Parra · Fall 2026" },
                { price: "$340", href: sawyerUrl.storefront(), ctaLabel: "Book", title: "On the Surface: Decorative Techniques", meta: "with Nina Berinstein · Jul 10–31 (4 weeks)" },
                { price: "$265", href: sawyerUrl.storefront(), ctaLabel: "Book", title: "Nerikomi & Neriage", meta: "with a/d gayle · Jul 18–19" },
                { price: "$295", href: sawyerUrl.storefront(), ctaLabel: "Book", title: "Glaze Chemistry & Application", meta: "with Michael Gundlach · Aug 29–30 + Sep 2" },
                { price: "$95", href: sawyerUrl.storefront(), ctaLabel: "Book", title: "Body Mechanics", meta: "with HanaKyle Moranz · dates tba" },
                { price: "$185", href: sawyerUrl.storefront(), ctaLabel: "Book", title: "Teapots!", meta: "with Ian Privett" },
                { price: "$150", href: sawyerUrl.storefront(), ctaLabel: "Book", title: "Get a Handle on Mugs", meta: "with Barbara Stone" },
                { price: "$185", href: sawyerUrl.storefront(), ctaLabel: "Book", title: "Get Lit: Lamp Making", meta: "with TBD" },
            ],
        },
        {
            heading: "Good to know", tint: true,
            body: "Join our mailing list or follow @clayspace_bk to hear about new workshops first. Cancellation: a full refund minus a $50 processing fee up to 1 week before the first class; no refunds within 48 hours of the start or for no-shows.",
        },
    ],
};

export default function page() { return <ProgramMain data={data} />; }
