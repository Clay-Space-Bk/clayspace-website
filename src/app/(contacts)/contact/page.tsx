import ContactMain from '@/components/clayspace/ContactMain';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Contact",
    description: "Visit Clay Space at 275 Calyer Street, Greenpoint, Brooklyn, near the Greenpoint Ave G stop. Hours, who to email, and a form to send us a note.",
};

const page = () => {
    return <ContactMain />;
};

export default page;
