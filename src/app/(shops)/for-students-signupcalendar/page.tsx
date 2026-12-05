import Redirect from "@/components/clayspace/Redirect";
import { Metadata } from "next";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "Clay Space — Student Sign-Up Calendar",
};

export default function page() {
    return <Redirect to="/student-portal" label="Student Sign-Up Calendar" />;
}
