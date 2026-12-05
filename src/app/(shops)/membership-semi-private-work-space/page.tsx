import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Semi-Private Work-Space Membership",
};

export default function page() {
    return <Redirect to="/membership" label="Semi-Private Work-Space Membership" />;
}
