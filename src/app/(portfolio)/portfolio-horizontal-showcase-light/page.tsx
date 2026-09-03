
import PortfolioHorizontalShowcase from '@/pages/portfolios/portfolio-horizontal-showcase/PortfolioHorizontalShowcase';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Studio ONE",
};

const page = () => {
    return (
        <PortfolioHorizontalShowcase />
    );
};

export default page;