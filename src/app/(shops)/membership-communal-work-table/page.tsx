import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Communal Work-Table Membership",
};

export default function page() {
    return <Redirect to="/membership" label="Communal Work-Table Membership" />;
}
