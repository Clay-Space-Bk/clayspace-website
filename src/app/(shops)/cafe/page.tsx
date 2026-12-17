import CafePageMain from '@/components/clayspace/CafePageMain';
import { Metadata } from 'next';
import { getSnapshot, sectionOrder } from '@/lib/content';

export const metadata: Metadata = {
    title: "Clay Space — Café",
    description: "The Clay Space Café menu: drip coffee, cortados, lattes, cold brew, loose-leaf tea, matcha and chai, plus croissants, muffins, cookies and bagels.",
};

export default async function page() {
    // Passed only when the snapshot changes the order (src/lib/content/sections.ts).
    const sections = sectionOrder(await getSnapshot(), "/cafe")?.filter((k) => k !== "hero");
    return <CafePageMain {...(sections ? { sections } : {})} />;
}
