import ClaySpaceHome from "@/components/pages/ClaySpaceHome";
import { HERO_TITLE } from "@/components/hero-banner/StartupAgencyHero";
import { copy, copyProps, pageCopy, pageMetadata } from "@/lib/content";

// Title and description: SEO_PAGES in src/lib/content/slots.ts; a published
// pages[].seo overrides them (src/lib/content/seo.ts).
export const generateMetadata = () => pageMetadata("/");

export default async function Home() {
  return <ClaySpaceHome heroTitle={await copy("/", "hero.title", HERO_TITLE)} {...copyProps(await pageCopy("/"))} />;
}
