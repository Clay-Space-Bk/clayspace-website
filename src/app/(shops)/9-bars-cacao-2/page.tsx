import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — 9 Bars Cacao",
};

export default function page() {
    return <Redirect to="/events" label="9 Bars Cacao" />;
}
