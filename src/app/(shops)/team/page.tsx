import TeamMain from '@/components/clayspace/TeamMain';
import { copyProps, getSnapshot, pageCopy, pageMetadata, teamGroups } from '@/lib/content';

// Title and description: SEO_PAGES in src/lib/content/slots.ts; a published
// pages[].seo overrides them (src/lib/content/seo.ts).
export const generateMetadata = () => pageMetadata("/team");

export default async function page() {
    return <TeamMain groups={teamGroups(await getSnapshot())} {...copyProps(await pageCopy("/team"))} />;
}
