import AboutMain from '@/components/clayspace/AboutMain';
import { copyProps, getSnapshot, pageCopyFrom, pageMetadata, sectionOrder, teamGroups } from '@/lib/content';
import { TEAM_GROUPS } from '@/lib/content/builtin/team';

// Title and description: SEO_PAGES in src/lib/content/slots.ts; a published
// pages[].seo overrides them (src/lib/content/seo.ts).
export const generateMetadata = () => pageMetadata("/about");

// "A team effort" lists the admin team — the first group on /team.
const page = async () => {
    const snapshot = await getSnapshot();
    const admin = teamGroups(snapshot).find((g) => g.title === TEAM_GROUPS[0]);
    // Section order and copy are passed only when the snapshot changes them,
    // so the built-in page's props (and HTML) are untouched.
    const sections = sectionOrder(snapshot, "/about");
    return <AboutMain team={admin?.people ?? []} {...(sections ? { sections } : {})} {...copyProps(pageCopyFrom(snapshot, "/about"))} />;
};

export default page;
