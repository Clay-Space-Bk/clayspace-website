import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Camp Descriptions",
};

export default function page() {
    return <Redirect to="/clay-camp" label="Camp Descriptions" />;
}
