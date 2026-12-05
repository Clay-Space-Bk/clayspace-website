import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Meet the Team",
};

export default function page() {
    return <Redirect to="/team" label="Meet the Team" />;
}
