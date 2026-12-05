import StudioMapMain from '@/components/clayspace/StudioMapMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Studio Map",
    description: "A room-by-room map of Clay Space in Greenpoint: the first floor (café and shop, classrooms, kids rooms, communal studio, glaze area, kilns, Annex, Flex Room) and the members’ studio.",
};

export default function page() { return <StudioMapMain />; }
