import LoginMain from '@/components/pages/LoginMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Login",
    description: "Log in to your account with Clay Space Ceramic Center, a community ceramics studio at 275 Calyer Street, Greenpoint, Brooklyn.",
};

const page = () => {
    return (
        <LoginMain />
    );
};

export default page;