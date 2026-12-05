import ShopMain from '@/components/pages/ShopMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Shop",
    description: "Clay, tools and finished ceramics from the Clay Space studio at 275 Calyer Street in Greenpoint, Brooklyn.",
};

const page = () => {

    return (
        <ShopMain />
    );
};

export default page;