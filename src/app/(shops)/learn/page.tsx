import LearnMain from '@/components/clayspace/LearnMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Learn: Techniques & Tools",
    description: "A guide to pottery and ceramics techniques, each paired with the tools it requires: clay prep, handbuilding, wheel throwing, glazing, firing and more.",
};

export default function page() { return <LearnMain />; }
