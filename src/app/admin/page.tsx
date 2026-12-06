import type { Metadata } from "next";
import AdminChooser from "@/components/clayspace/admin/AdminChooser";

export const metadata: Metadata = {
    title: "Clay Space — Admin",
    robots: { index: false, follow: false },
};

export default function Page() {
    return <AdminChooser />;
}
