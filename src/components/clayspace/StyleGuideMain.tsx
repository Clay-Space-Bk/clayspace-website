"use client";
import ShopModernFooter from "@/layouts/footers/ShopModernFooter";
import ShopModernHeader from "@/layouts/headers/ShopModernHeader";
import CartOffcanvas from "@/components/offcanvas/CartOffcanvas";
import SearchArea from "@/components/search-area/SearchArea";
import { PACKAGE_SOURCE } from "@/lib/design/tokens";
import StyleGuideSections from "./StyleGuideSections";

/* /style-guide — a live view of @clayspace/tokens.

   Everything on this page is read from the token package: the swatches,
   their names and notes, the type scale, weights and corners. Change
   tokens.json in clayspace-tokens, run `npm run tokens:sync -- <tag>`, and
   this page and the whole site change together. Nothing here is typed in.
   To try changes before releasing them, use designer mode at /admin/design. */

const StyleGuideMain = () => (
    <>
        <CartOffcanvas />
        <SearchArea />
        <ShopModernHeader variantClass="shop-white-header" useWhiteLogo />
        <StyleGuideSections src={PACKAGE_SOURCE} />
        <ShopModernFooter />
    </>
);

export default StyleGuideMain;
