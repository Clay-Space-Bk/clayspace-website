import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Kids Class Registration",
};

export default function page() {
    return <Redirect to="/camps" label="Kids Class Registration" />;
}
