import ContactMain from '@/components/clayspace/ContactMain';
import { copyProps, pageCopy, pageMetadata } from '@/lib/content';

// Title and description: SEO_PAGES in src/lib/content/slots.ts; a published
// pages[].seo overrides them (src/lib/content/seo.ts).
export const generateMetadata = () => pageMetadata("/contact");

const page = async () => {
    return <ContactMain {...copyProps(await pageCopy("/contact"))} />;
};

export default page;
