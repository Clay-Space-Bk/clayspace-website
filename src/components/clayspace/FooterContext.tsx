"use client";
import { createContext, useContext } from "react";
import { BUILTIN_FOOTER, type FooterGroup } from "@/lib/content/footer";

// The footer groups ShopModernFooter renders. src/app/layout.tsx provides
// them only when the snapshot publishes a footer (contract v1.3); without a
// provider it is the built-in footer, so an unpublished build's markup and
// flight data are what they were.
const FooterContext = createContext<FooterGroup[]>(BUILTIN_FOOTER);

export const FooterProvider = ({ footer, children }: { footer: FooterGroup[]; children: React.ReactNode }) => (
    <FooterContext.Provider value={footer}>{children}</FooterContext.Provider>
);

export const useFooter = () => useContext(FooterContext);
