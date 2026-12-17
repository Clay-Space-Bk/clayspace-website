import CursorAndBackgroundProvider from '@/components/provider/CustomCursorProvider';
import AnimationWrapper from '@/components/shared/Animation/AnimationWrapper';
import ScrollSmoothProvider from '@/components/provider/ScrollSmoothProvider';
import ShopProductArea from '@/components/product/ShopProductArea';
import ShopModernFooter from '@/layouts/footers/ShopModernFooter';
import ShopModernHeader from '@/layouts/headers/ShopModernHeader';
import CartOffcanvas from '@/components/offcanvas/CartOffcanvas';
import BackToTop from '@/components/shared/BackToTop/BackToTop';
import SearchArea from '@/components/search-area/SearchArea';
import { slotText, type PageCopy } from '@/lib/content/slot-text';

// `copy`: published page copy for /shop (slots.ts); absent when none.
const ShopMain = ({ copy }: { copy?: PageCopy }) => {
    const t = slotText(copy);
    return (
        <ScrollSmoothProvider>
            <CursorAndBackgroundProvider bgColor='var(--cs-cream)'>
                <AnimationWrapper>
                    <div id="magic-cursor" className="cursor-bg-red">
                        <div id="ball"></div>
                    </div>

                    {/* Global Components */}
                    <BackToTop />
                    <CartOffcanvas />
                    <SearchArea />
                    <ShopModernHeader />

                    <div id="smooth-wrapper">
                        <div id="smooth-content">
                            {/* Main Content Sections */}
                            <main>
                                {/* The page had no <h1>. Search and answer engines use the
                                    top-level heading to work out what a page is about, and
                                    this one is listed in the sitemap. */}
                                <div style={{ padding: "48px clamp(24px, 8vw, 90px) 0" }}>
                                    <h1 style={{ fontSize: "var(--cs-size-display-s)", margin: "0 0 12px" }}>
                                        {t("hero.title", "Shop")}
                                    </h1>
                                    <p style={{ margin: 0, maxWidth: "58ch" }}>
                                        {t("lede", "Clay, tools and finished ceramics from the Clay Space studio in Greenpoint, Brooklyn.")}
                                    </p>
                                </div>
                                <ShopProductArea />
                            </main>
                            <ShopModernFooter />
                        </div>
                    </div>
                </AnimationWrapper>
            </CursorAndBackgroundProvider>
        </ScrollSmoothProvider>
    );
};

export default ShopMain;