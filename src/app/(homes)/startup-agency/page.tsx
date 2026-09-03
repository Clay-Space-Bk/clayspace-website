import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    title: "Clay Space — Ceramic Center in Greenpoint, Brooklyn",
};

// This page became the site's home; keep the old path working.
export default function page() {
    return <Redirect to="/" />;
}
