import CafePageMain from '@/components/clayspace/CafePageMain';
import { copyProps, getSnapshot, pageCopyFrom, pageMetadata, sectionOrder } from '@/lib/content';

// Title and description: SEO_PAGES in src/lib/content/slots.ts; a published
// pages[].seo overrides them (src/lib/content/seo.ts).
export const generateMetadata = () => pageMetadata("/cafe");

export default async function page() {
    const snapshot = await getSnapshot();
    // Passed only when the snapshot changes them (src/lib/content/sections.ts, copy.ts).
    const sections = sectionOrder(snapshot, "/cafe")?.filter((k) => k !== "hero");
    return <CafePageMain {...(sections ? { sections } : {})} {...copyProps(pageCopyFrom(snapshot, "/cafe"))} />;
}
