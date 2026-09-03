import { MenuItem } from "@/types/menu-d-t";

// Clay Space primary navigation — five top-level items, everything else nested.
const headerMenuData: MenuItem[] = [
  {
    id: 1,
    title: "Membership",
    link: "/membership",
    pluseIncon: true,
    active: true,
    hasDropdown: true,
    children: true,
    submenus: [
      { title: "Levels & Pricing", link: "/membership" },
      { title: "Amenities & Perks", link: "/about#amenities" },
      { title: "Member Portal", link: "/member-portal" },
    ],
  },
  {
    id: 2,
    title: "Classes",
    link: "/classes",
    pluseIncon: true,
    hasDropdown: true,
    children: true,
    submenus: [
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
    pluseIncon: true,
    hasDropdown: true,
    children: true,
    submenus: [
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
    pluseIncon: true,
    hasDropdown: true,
    children: true,
    submenus: [
      { title: "Upcoming Events", link: "/events" },
      { title: "Journal", link: "/journal" },
    ],
  },
  {
    id: 5,
    title: "About",
    link: "/about",
    pluseIncon: true,
    hasDropdown: true,
    children: true,
    submenus: [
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

export default headerMenuData;
