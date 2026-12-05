import CeramicsMain from '@/components/clayspace/CeramicsMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Ceramics Shop",
    description: "Handmade pottery, studio staples, clay and tools from Clay Space, much of it made by our members: mugs, bowls, planters, vases, tea sets and tool kits.",
};

export default function page() { return <CeramicsMain />; }
