import PortfolioPerspectiveSlider from '@/pages/portfolios/portfolio-perspective-slider/PortfolioPerspectiveSlider';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Studio ONE",
};

const page = () => {
    return (
        <PortfolioPerspectiveSlider />
    );
};

export default page;