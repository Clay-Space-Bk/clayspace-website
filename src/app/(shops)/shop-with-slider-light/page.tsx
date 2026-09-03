import ShopWithSliderMain from '../../../pages/shops/shop-with-slider/ShopWithSliderMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Brooklyn Community Ceramic Studio: Classes, Camps & Workshops",
};

const page = () => {

    return (
        <ShopWithSliderMain />
    );
};

export default page;