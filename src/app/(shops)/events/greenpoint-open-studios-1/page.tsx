import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Greenpoint Open Studios",
};

export default function page() {
    return <Redirect to="/events" label="Greenpoint Open Studios" />;
}
