import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — COVID-19 Protocols",
};

export default function page() {
    return <Redirect to="/rules-policies#health" label="COVID-19 Protocols" />;
}
