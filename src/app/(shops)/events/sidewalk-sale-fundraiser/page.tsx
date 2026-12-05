import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Sidewalk Sale Fundraiser",
};

export default function page() {
    return <Redirect to="/events" label="Sidewalk Sale Fundraiser" />;
}
