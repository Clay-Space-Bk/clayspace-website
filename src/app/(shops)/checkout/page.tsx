import CheckoutMain from '@/components/clayspace/CheckoutPageMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Checkout",
    description: "Review and complete your Clay Space order.",
};

const page = () => {
    return (
        <CheckoutMain />
    );
};

export default page;