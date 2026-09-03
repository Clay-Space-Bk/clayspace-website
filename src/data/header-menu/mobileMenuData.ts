// Clay Space mobile navigation — mirrors the five-item desktop nav.
interface MenuLink {
    title: string;
    link: string;
    badge?: string;
}

interface SubMenuItem extends MenuLink {
    submenu?: MenuLink[];
}

interface MenuItem {
    id: number;
    title: string;
    link: string;
    megaMenu: boolean;
    submenu?: SubMenuItem[];
}

const mobileMenuData: MenuItem[] = [
    {
        id: 1,
        title: "Membership",
        link: "/membership",
        megaMenu: false,
        submenu: [
            { title: "Levels & Pricing", link: "/membership" },
            { title: "Amenities & Perks", link: "/about#amenities" },
            { title: "Member Portal", link: "/member-portal" },
        ],
    },
    {
        id: 2,
        title: "Classes",
        link: "/classes",
        megaMenu: false,
        submenu: [
            { title: "Semester Classes", link: "/classes" },
            { title: "TryNight & ClayDate", link: "/classes" },
            { title: "Workshops", link: "/workshops" },
            { title: "For Kids — Camps & After School", link: "/camps" },
            { title: "Private Lessons & Parties", link: "/events" },
            { title: "Student Portal", link: "/student-portal" },
        ],
    },
    {
        id: 3,
        title: "Shop",
        link: "/shop",
        megaMenu: false,
        submenu: [
            { title: "Shop All", link: "/shop" },
            { title: "Ceramics", link: "/ceramics" },
            { title: "Gift Cards", link: "/gift-cards" },
            { title: "Outside Firing", link: "/outside-firing-portal" },
        ],
    },
    {
        id: 4,
        title: "Events",
        link: "/events",
        megaMenu: false,
        submenu: [
            { title: "Upcoming Events", link: "/events" },
            { title: "Journal", link: "/journal" },
        ],
    },
    {
        id: 5,
        title: "About",
        link: "/about",
        megaMenu: false,
        submenu: [
            { title: "Our Story", link: "/about#story" },
            { title: "Meet the Team", link: "/about#team" },
            { title: "Services & Firing", link: "/about#services" },
            { title: "Centered in Equity", link: "/about#equity" },
            { title: "FAQ", link: "/about#faq" },
            { title: "Careers", link: "/careers" },
            { title: "Contact us", link: "/contact" },
        ],
    },
];

export default mobileMenuData;
