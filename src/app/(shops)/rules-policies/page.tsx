import RulesMain from '@/components/clayspace/RulesMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Rules & Policies",
    description: "Studio rules for Clay Space members and students: open studio hours, bench time, class cancellation, cleaning, firing and pick-up.",
};

export default function page() { return <RulesMain />; }
