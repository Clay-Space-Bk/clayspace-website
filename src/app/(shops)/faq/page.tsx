import FaqMain from '@/components/clayspace/FaqMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — FAQ",
    description: "Answers for newcomers to Clay Space: location and hours, classes, membership requirements, clay bodies, glazes, firing prices, kilns and accessibility.",
};

export default function page() { return <FaqMain />; }
