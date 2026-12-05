import RegisterMain from '@/components/pages/RegisterMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Register",
    description: "Create an account with Clay Space Ceramic Center, a community ceramics studio at 275 Calyer Street, Greenpoint, Brooklyn.",
};

const page = () => {
    return (
        <RegisterMain />
    );
};

export default page;