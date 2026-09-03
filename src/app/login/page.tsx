import LoginMain from '@/page-components/login/LoginMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Login",
};

const page = () => {
    return (
        <LoginMain />
    );
};

export default page;