import PortfolioHorizontalShowcase from '@/pages/portfolios/portfolio-horizontal-showcase/PortfolioHorizontalShowcase';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Home 2",
};

// Home Page 2 — the horizontal showcase landing (portfolio-horizontal-showcase-light).
const page = () => {
    return (
        <PortfolioHorizontalShowcase />
    );
};

export default page;
