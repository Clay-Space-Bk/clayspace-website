// The site's information architecture: seven branches, everything else nested
// underneath. Both the mobile rail (ClayNavRail) and the desktop mega menu
// (ClayMegaMenu) render from this one list, so they cannot drift apart.

export const navIcon = (name: string) => `/assets/img/ceramic-icons/${name}.svg`;

export type NavSub = { label: string; href: string; group?: string };
export type NavItem = {
    label: string;
    href?: string;
    icon: string;
    children?: NavSub[];
    // desktop mega menu only
    blurb?: string;
    cta?: { label: string; href: string };
    image?: { src: string; alt: string };
};

const img = (name: string) => `/assets/img/clayspace/studio/${name}.jpg`;

export const nav: NavItem[] = [
    {
        label: "Membership", icon: navIcon("membership"),
        blurb: "A bench of your own in a fully equipped ceramic center, with round-the-clock access.",
        cta: { label: "See levels & pricing", href: "/membership" },
        image: { src: img("studio-wheel-room-overhead"), alt: "Members throwing on wheels beside shelves of greenware" },
        children: [
            { label: "Levels & Pricing", href: "/membership" },
            { label: "Apply for Membership", href: "/membership/apply" },
            { label: "Amenities & Perks", href: "/about#amenities" },
            { label: "Member Portal", href: "/member-portal" },
        ],
    },
    {
        label: "Classes", icon: navIcon("classes"),
        blurb: "Wheel, handbuilding and glaze classes for adults at every level, from a first TryNight to independent study.",
        cta: { label: "Browse classes", href: "/classes" },
        image: { src: img("studio-throwing-vase"), alt: "A potter throwing a vase on the wheel" },
        children: [
            { label: "Semester Classes", href: "/classes" },
            { label: "TryNight & ClayDate", href: "/classes" },
            { label: "Workshops", href: "/workshops" },
            { label: "Student Portal", href: "/student-portal" },
        ],
    },
    {
        label: "Kid Camps", icon: navIcon("camps"),
        blurb: "After-school Clay Play, summer camps, TryDays and parties for ages 5 and up.",
        cta: { label: "All kids classes", href: "/camps" },
        image: { src: "/assets/img/clayspace/products/product-06.jpg", alt: "An adult and child rolling a clay slab with leaves" },
        children: [
            { label: "All Kids Classes", href: "/camps", group: "Classes" },
            { label: "Clay Play After School", href: "/after-school-program", group: "Classes" },
            { label: "TryDays & Kids Workshops", href: "/trydays", group: "Classes" },
            { label: "Clay Camp", href: "/clay-camp", group: "Camps & parties" },
            { label: "Clay Date", href: "/clay-date", group: "Camps & parties" },
            { label: "Private Lessons & Parties", href: "/private-lessons-events-kids", group: "Camps & parties" },
        ],
    },
    {
        label: "Shop", icon: navIcon("ceramics"),
        blurb: "Clay, tools and finished ceramics, plus gift cards and firing for outside work.",
        cta: { label: "Shop all", href: "/shop" },
        image: { src: img("studio-glaze-tiles"), alt: "Rows of glaze test tiles in every colour" },
        children: [
            { label: "Shop All", href: "/shop" },
            { label: "Ceramics", href: "/ceramics" },
            { label: "Gift Cards", href: "/gift-cards" },
            { label: "Outside Firing", href: "/firing-inquiry" },
            { label: "Commissions", href: "/commissions" },
        ],
    },
    {
        label: "Events", icon: navIcon("workshops"),
        blurb: "Open studios, markets, residency shows and community nights at 275 Calyer Street.",
        cta: { label: "See what's on", href: "/events" },
        image: { src: img("studio-wedging-clay"), alt: "Wedging clay at the studio tool wall" },
        children: [
            { label: "Upcoming Events", href: "/events" },
            { label: "Journal", href: "/journal" },
        ],
    },
    {
        label: "Café", icon: navIcon("cafe"),
        blurb: "Coffee, tea and pastries, right inside the studio at 275 Calyer Street.",
        cta: { label: "See the menu", href: "/cafe" },
        image: { src: "/assets/img/clayspace/products/product-10.jpg", alt: "The Clay Space café" },
        children: [
            { label: "Coffee", href: "/cafe#coffee" },
            { label: "Tea & More", href: "/cafe#tea" },
            { label: "Pastries & Bites", href: "/cafe#bites" },
        ],
    },
    {
        label: "About", icon: navIcon("about"),
        blurb: "A communal clay studio since 2006, now in the Greenpoint Industrial Center.",
        cta: { label: "Our story", href: "/about#story" },
        image: { src: img("studio-wheel-room"), alt: "The Clay Space wheel room under tall factory windows" },
        children: [
            { label: "Our Story", href: "/about#story" },
            { label: "Meet the Team", href: "/about#team" },
            { label: "Studio Map", href: "/studio-map" },
            { label: "Services & Firing", href: "/about#services" },
            { label: "Centered in Equity", href: "/centered-in-equity" },
            { label: "FAQ", href: "/about#faq" },
            { label: "Rules & Policies", href: "/rules-policies" },
            { label: "Careers", href: "/careers" },
            { label: "Contact us", href: "/contact" },
        ],
    },
];
