import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Wheel Throwing Classroom",
};

export default function page() {
    return <Redirect to="/about#amenities" label="Wheel Throwing Classroom" />;
}
