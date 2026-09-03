import FaqMain from '@/pages/faq/FaqMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — FAQ",
};

const page = () => {
    return (
        <FaqMain />
    );
};

export default page;