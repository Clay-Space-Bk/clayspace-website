import CafePageMain from '@/components/clayspace/CafePageMain';
import { copyProps, pageCopy, pageMetadata } from '@/lib/content';

// Title and description: SEO_PAGES in src/lib/content/slots.ts; a published
// pages[].seo overrides them (src/lib/content/seo.ts).
export const generateMetadata = () => pageMetadata("/cafe");

export default async function page() { return <CafePageMain {...copyProps(await pageCopy("/cafe"))} />; }
