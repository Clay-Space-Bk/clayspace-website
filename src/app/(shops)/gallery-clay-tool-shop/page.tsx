import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Clay and Tool Shop",
};

export default function page() {
    return <Redirect to="/about#amenities" label="Clay and Tool Shop" />;
}
