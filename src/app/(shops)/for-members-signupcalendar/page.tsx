import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Member Sign-Up Calendar",
};

export default function page() {
    return <Redirect to="/member-portal" label="Member Sign-Up Calendar" />;
}
