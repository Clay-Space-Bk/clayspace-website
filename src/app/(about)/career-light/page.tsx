import CareerMain from '@/pages/about/career/CareerMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Careers",
};

const page = () => {
    return (
        <CareerMain />
    );
};

export default page;