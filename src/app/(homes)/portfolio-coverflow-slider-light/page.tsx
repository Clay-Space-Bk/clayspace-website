import PortfolioCoverflowMain from '@/pages/portfolios/portfolio-coverflow/PortfolioCoverflowMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Clay Space — Studio ONE",
};

const page = () => {
  return (
    <PortfolioCoverflowMain />
  );
};

export default page;