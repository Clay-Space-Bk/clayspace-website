import GlobalVideoModal from "@/components/Popup/GlobalVideoModal";
import HashScroll from "@/components/clayspace/HashScroll";
import { VideoProvider } from "@/provider/VideoProvider";
import AppProvider from "@/provider/AppProvider";
import Wrapper from "@/layouts/wrapper";
import type { Metadata } from "next";
import "swiper/css/bundle";
import "./globals.scss";

const SITE = "https://www.clayspacebk.com";
const BLURB =
  "Clay Space is a community ceramic center in Greenpoint, Brooklyn — pottery classes, workshops, kids camps, memberships, a shop, and a café.";

import JsonLd from "@/components/seo/JsonLd";
import Analytics from "@/components/seo/Analytics";
import { organizationSchema } from "@/lib/structured-data";
import { NavProvider } from "@/components/clayspace/NavContext";
import { resolveNav } from "@/components/clayspace/navData";
import { getSnapshot } from "@/lib/content";

export const metadata: Metadata = {
  // metadataBase resolves every relative og/twitter image to an absolute URL.
  // www is canonical: the apex 301-redirects here.
  metadataBase: new URL(SITE),
  title: "Brooklyn Community Ceramic Studio: Classes, Camps & Workshops",
  description: BLURB,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Clay Space",
    locale: "en_US",
    url: SITE,
    title: "Clay Space — ceramic center in Greenpoint, Brooklyn",
    description: BLURB,
    images: [{
      url: "/assets/img/clayspace/og-default.jpg",
      width: 1200,
      height: 630,
      alt: "The Clay Space storefront on Calyer Street at dusk",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Clay Space — ceramic center in Greenpoint, Brooklyn",
    description: BLURB,
    images: ["/assets/img/clayspace/og-default.jpg"],
  },
};

// The nav comes from the published content snapshot when it has one, else
// navData.ts (see src/lib/content). Resolved once here, at build time.
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nav = resolveNav((await getSnapshot()).nav);
  return (
    <html lang="en" className="no-js clayspace-light" data-scroll-behavior="smooth" suppressHydrationWarning={true}>
      <body suppressHydrationWarning={true} className="tp-magic-cursor">
        <JsonLd data={organizationSchema()} />
        <AppProvider>
          <NavProvider nav={nav}>
            <Wrapper>
              <HashScroll />
              <VideoProvider>
                  {children}
              </VideoProvider>
              <GlobalVideoModal />
            </Wrapper>
          </NavProvider>
          <Analytics />
        </AppProvider>
      </body>
    </html>
  );
}