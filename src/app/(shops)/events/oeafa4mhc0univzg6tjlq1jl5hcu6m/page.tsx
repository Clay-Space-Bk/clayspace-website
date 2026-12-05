import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Event",
};

export default function page() {
    return <Redirect to="/events" label="This Event" />;
}
