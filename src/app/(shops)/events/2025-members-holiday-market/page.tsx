import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — 2025 Members' Holiday Market",
};

export default function page() {
    return <Redirect to="/events" label="2025 Members' Holiday Market" />;
}
