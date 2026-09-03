import ShopMain from '@/page-components/shops/shop/ShopMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Shop",
};

const page = () => {

    return (
        <ShopMain />
    );
};

export default page;