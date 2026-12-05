import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Kids One-Time Classes",
};

export default function page() {
    return <Redirect to="/trydays" label="Kids One-Time Classes" />;
}
