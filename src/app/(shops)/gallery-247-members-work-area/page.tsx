import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — 24/7 Members' Work Area",
};

export default function page() {
    return <Redirect to="/about#amenities" label="24/7 Members' Work Area" />;
}
