import ClayHomeCards from '@/components/clayspace/ClayHomeCards';
import ShopModernHeader from '@/layouts/headers/ShopModernHeader';
import ShopModernFooter from '@/layouts/footers/ShopModernFooter';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Home",
};

// Category-card home: each card is a nav dropdown exposed (title + sub-items) over media.
const page = () => {
    return (
        <>
            <ShopModernHeader />
            <main>
                <ClayHomeCards />
            </main>
            <ShopModernFooter />
        </>
    );
};

export default page;
