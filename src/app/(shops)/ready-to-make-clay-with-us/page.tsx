import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Ready to Make Clay With Us",
};

export default function page() {
    return <Redirect to="/classes" label="Ready to Make Clay With Us" />;
}
