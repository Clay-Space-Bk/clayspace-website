import ClaySpaceHome from "@/components/pages/ClaySpaceHome";
import { HERO_TITLE } from "@/components/hero-banner/StartupAgencyHero";
import { copyFrom, copyProps, getSnapshot, pageCopyFrom, pageMetadata, sectionOrder } from "@/lib/content";

// Title and description: SEO_PAGES in src/lib/content/slots.ts; a published
// pages[].seo overrides them (src/lib/content/seo.ts).
export const generateMetadata = () => pageMetadata("/");

export default async function Home() {
  const snapshot = await getSnapshot();
  // Section order is passed only when the snapshot changes it (src/lib/content/sections.ts);
  // copy only when the snapshot publishes some (copyProps). Either way the
  // built-in page's props — and its HTML — are untouched.
  const sections = sectionOrder(snapshot, "/");
  return (
    <ClaySpaceHome
      heroTitle={copyFrom(snapshot, "/", "hero.title", HERO_TITLE)}
      {...(sections ? { sections } : {})}
      {...copyProps(pageCopyFrom(snapshot, "/"))}
    />
  );
}
