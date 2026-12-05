import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — The Great Brooklyn Throw Down",
};

export default function page() {
    return <Redirect to="/events" label="The Great Brooklyn Throw Down" />;
}
