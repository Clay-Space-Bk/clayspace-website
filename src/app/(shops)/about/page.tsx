import AboutMain from '@/components/clayspace/AboutMain';
import { Metadata } from 'next';
import { getSnapshot, teamGroups } from '@/lib/content';
import { TEAM_GROUPS } from '@/lib/content/builtin/team';

export const metadata: Metadata = {
    title: "Clay Space — About",
    description: "Clay Space is a community ceramic center in Greenpoint, Brooklyn, making clay communal since 2006: our story, team, amenities, six kilns, services and residency.",
};

// "A team effort" lists the admin team — the first group on /team.
const page = async () => {
    const admin = teamGroups(await getSnapshot()).find((g) => g.title === TEAM_GROUPS[0]);
    return <AboutMain team={admin?.people ?? []} />;
};

export default page;
