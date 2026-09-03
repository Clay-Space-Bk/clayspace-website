
import MyAccountMain from '@/pages/shops/my-account/MyAccountMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — My Account",
};

const page = () => {

    return (
        <MyAccountMain />
    );
};

export default page;