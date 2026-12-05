import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Ready for Retail Workshop",
};

export default function page() {
    return <Redirect to="/events" label="Ready for Retail Workshop" />;
}
