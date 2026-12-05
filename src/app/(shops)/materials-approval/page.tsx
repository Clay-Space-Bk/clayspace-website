import ClayFormMain, { FormData } from '@/components/clayspace/ClayFormMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Outside Materials Approval",
    description: "Members and students: get outside clay or glaze approved before using it at Clay Space, to keep the studio and kilns safe.",
    robots: { index: false },
};

const data: FormData = {
    kicker: "Members & students · Materials",
    title: "Outside materials approval",
    lede: "Any clay or glaze from outside the studio must be approved before you use it here. Tell us what it is and we'll confirm by email — please don't bring it in until we do.",
    heroImg: "/assets/img/clayspace/products/product-07.jpg",
    email: "info@clayspacebk.com",
    formKey: "materials",
    steps: [
        { heading: "Tell us", body: "The product, the maker and the firing range." },
        { heading: "We check", body: "We review it against our kilns and firing schedule." },
        { heading: "We confirm", body: "You'll hear back by email before you use it." },
    ],
    notes: [
        "Include the manufacturer's product name or code — a link to its data sheet helps most.",
        "Materials that aren't rated for our firing temperatures can damage kiln shelves and other people's work.",
    ],
    submitLabel: "Send for approval",
    fields: [
        { name: "Name", label: "Name", required: true },
        { name: "Email", label: "Email", type: "email", required: true },
        { name: "I am a", label: "I am a", type: "select", required: true, options: ["Member", "Student"] },
        { name: "Material", label: "Material", type: "select", required: true, options: ["Clay body", "Glaze", "Underglaze or slip", "Something else"] },
        { name: "Product", label: "Product name and maker", required: true, placeholder: "e.g. Laguna B-Mix 5, WC-401" },
        { name: "Cone", label: "Firing range (cone)", placeholder: "e.g. cone 5–6" },
        { name: "Data sheet", label: "Link to data sheet or product page", wide: true },
        { name: "Use", label: "How will you use it?", type: "textarea", wide: true, placeholder: "Quantity, what you're making, how it'll be fired…" },
    ],
};

export default function page() { return <ClayFormMain data={data} />; }
