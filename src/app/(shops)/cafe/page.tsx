import CafePageMain from '@/components/clayspace/CafePageMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Café",
    description: "The Clay Space Café menu: drip coffee, cortados, lattes, cold brew, loose-leaf tea, matcha and chai, plus croissants, muffins, cookies and bagels.",
};

export default function page() { return <CafePageMain />; }
