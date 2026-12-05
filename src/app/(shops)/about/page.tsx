import AboutMain from '@/components/clayspace/AboutMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — About",
    description: "Clay Space is a community ceramic center in Greenpoint, Brooklyn, making clay communal since 2006: our story, team, amenities, six kilns, services and residency.",
};

const page = () => {
    return <AboutMain />;
};

export default page;
