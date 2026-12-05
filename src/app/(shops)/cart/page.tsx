
import CartMain from '@/components/clayspace/CartPageMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Cart",
    description: "Review the items in your Clay Space cart before checkout.",
};

const page = () => {

    return (
        <CartMain />
    );
};

export default page;