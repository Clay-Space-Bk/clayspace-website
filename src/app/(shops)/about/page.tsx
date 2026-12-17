import AboutMain from '@/components/clayspace/AboutMain';
import { copyProps, getSnapshot, pageCopy, pageMetadata, teamGroups } from '@/lib/content';
import { TEAM_GROUPS } from '@/lib/content/builtin/team';

// Title and description: SEO_PAGES in src/lib/content/slots.ts; a published
// pages[].seo overrides them (src/lib/content/seo.ts).
export const generateMetadata = () => pageMetadata("/about");

// "A team effort" lists the admin team — the first group on /team.
const page = async () => {
    const admin = teamGroups(await getSnapshot()).find((g) => g.title === TEAM_GROUPS[0]);
    return <AboutMain team={admin?.people ?? []} {...copyProps(await pageCopy("/about"))} />;
};

export default page;
