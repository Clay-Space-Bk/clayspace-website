import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Shop Small Greenpoint",
};

export default function page() {
    return <Redirect to="/events" label="Shop Small Greenpoint" />;
}
