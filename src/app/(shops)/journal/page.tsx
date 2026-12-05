import JournalMain from '@/components/clayspace/JournalMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Journal",
    description: "Stories from Clay Space: our first Centered in Equity residency cohort, the Great Brooklyn Throw Down, Greenpoint Open Studios and the Holiday Market.",
};

export default function page() { return <JournalMain />; }
