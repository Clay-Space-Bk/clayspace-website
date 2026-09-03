import TeamMain from '@/pages/team/team-light/TeamMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Meet the Team",
};

const page = () => {
    return (
        <TeamMain />
    );
};

export default page;