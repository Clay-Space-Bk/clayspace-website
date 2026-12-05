import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Glaze Application Room",
};

export default function page() {
    return <Redirect to="/about#amenities" label="Glaze Application Room" />;
}
