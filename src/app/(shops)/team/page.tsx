import TeamMain from '@/components/clayspace/TeamMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Meet the Team",
    description: "Meet the Clay Space team: the admin team, instructors, specialty instructors, studio techs and support staff behind our ceramic center in Greenpoint.",
};

export default function page() { return <TeamMain />; }
