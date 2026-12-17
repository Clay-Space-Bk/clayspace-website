import ClaySpaceHome from "@/components/pages/ClaySpaceHome";
import { Metadata } from "next";
import { HERO_TITLE } from "@/components/hero-banner/StartupAgencyHero";
import { copyFrom, getSnapshot, sectionOrder } from "@/lib/content";

export const metadata: Metadata = {
  title: "Clay Space — Ceramic Center in Greenpoint, Brooklyn",
  description: "A ceramic center in Greenpoint offering memberships, classes and community events for clay artists at every level. 275 Calyer Street, Brooklyn.",
};

export default async function Home() {
  const snapshot = await getSnapshot();
  // Section order is passed only when the snapshot changes it (src/lib/content/sections.ts).
  const sections = sectionOrder(snapshot, "/");
  return <ClaySpaceHome heroTitle={copyFrom(snapshot, "/", "hero.title", HERO_TITLE)} {...(sections ? { sections } : {})} />;
}
