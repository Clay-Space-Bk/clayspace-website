import ShopMain from '@/components/pages/ShopMain';
import { copyProps, pageCopy, pageMetadata } from '@/lib/content';

// Title and description: SEO_PAGES in src/lib/content/slots.ts; a published
// pages[].seo overrides them (src/lib/content/seo.ts).
export const generateMetadata = () => pageMetadata("/shop");

const page = async () => {

    return (
        <ShopMain {...copyProps(await pageCopy("/shop"))} />
    );
};

export default page;