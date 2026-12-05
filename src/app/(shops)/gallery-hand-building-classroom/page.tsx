import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Hand-Building Classroom",
};

export default function page() {
    return <Redirect to="/about#amenities" label="Hand-Building Classroom" />;
}
