import TeamMain from '@/components/clayspace/TeamMain';
import { Metadata } from 'next';
import { getSnapshot, teamGroups } from '@/lib/content';

export const metadata: Metadata = {
    title: "Clay Space — Meet the Team",
    description: "Meet the Clay Space team: the admin team, instructors, specialty instructors, studio techs and support staff behind our ceramic center in Greenpoint.",
};

export default async function page() {
    return <TeamMain groups={teamGroups(await getSnapshot())} />;
}
