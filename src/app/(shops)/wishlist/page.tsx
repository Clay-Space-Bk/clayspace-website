import WishlistMain from '@/components/pages/WishlistMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Wishlist",
    description: "Items you've saved to your Clay Space wishlist.",
};

const page = () => {
    return (
        <WishlistMain />
    );
};

export default page;