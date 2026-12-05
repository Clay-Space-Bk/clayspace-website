import StyleGuideMain from '@/components/clayspace/StyleGuideMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Style Guide",
    description: "The colors, type, buttons, cards and form elements that make up the Clay Space website, kept in a single reference.",
};

export default function page() { return <StyleGuideMain />; }
