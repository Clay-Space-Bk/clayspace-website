import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — BCAT Throw Down Closing Party",
};

export default function page() {
    return <Redirect to="/events" label="BCAT Throw Down Closing Party" />;
}
