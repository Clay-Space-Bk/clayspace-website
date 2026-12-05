import type { Metadata } from "next";
import AdminGate from "@/components/clayspace/AdminGate";

export const metadata: Metadata = {
    title: "Clay Space — Admin sign in",
    robots: { index: false, follow: false },
};

export default function Page() {
    return <AdminGate />;
}
