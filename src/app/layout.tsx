import GlobalVideoModal from "@/components/Popup/GlobalVideoModal";
import HashScroll from "@/components/clayspace/HashScroll";
import { VideoProvider } from "@/provider/VideoProvider";
import AppProvider from "@/provider/AppProvider";
import Wrapper from "@/layouts/wrapper";
import type { Metadata } from "next";
import "swiper/css/bundle";
import "./globals.scss";

import JsonLd from "@/components/seo/JsonLd";
import Analytics from "@/components/seo/Analytics";
import { organizationSchema } from "@/lib/structured-data";
import { NavProvider } from "@/components/clayspace/NavContext";
import { resolveNav } from "@/components/clayspace/navData";
import { FooterProvider } from "@/components/clayspace/FooterContext";
import { BUILTIN_FOOTER, resolveFooter } from "@/lib/content/footer";
import { getSnapshot, hiddenAnchors } from "@/lib/content";
import { getLiveSnapshot } from "@/lib/content/load";
import { BLURB, DEFAULT_SOCIAL_IMAGE, OPEN_GRAPH_BASE, SITE, SOCIAL_TITLE } from "@/lib/site-metadata";

const metadata: Metadata = {
  // metadataBase resolves every relative og/twitter image to an absolute URL.
  // www is canonical: the apex 301-redirects here.
  metadataBase: new URL(SITE),
  title: "Brooklyn Community Ceramic Studio: Classes, Camps & Workshops",
  description: BLURB,
  alternates: { canonical: "/" },
  openGraph: {
    ...OPEN_GRAPH_BASE,
    url: SITE,
    title: SOCIAL_TITLE,
    description: BLURB,
    images: [DEFAULT_SOCIAL_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: SOCIAL_TITLE,
    description: BLURB,
    images: [DEFAULT_SOCIAL_IMAGE.url],
  },
};

// Which content snapshot this build serves, for Studio ONE to read back
// (WBS N5): <meta name="content-snapshot" content="<snapshotId | builtin>">
// and <meta name="content-snapshot-kind" content="published | preview | builtin">.
// Pages never set `other`, so these survive Next's per-page metadata merge.
// The same values are at /content-snapshot.json (src/app/content-snapshot.json).
export async function generateMetadata(): Promise<Metadata> {
  const live = await getLiveSnapshot();
  return { ...metadata, other: { "content-snapshot": live.snapshotId, "content-snapshot-kind": live.kind } };
}

// The nav comes from the published content snapshot when it has one, else
// navData.ts (see src/lib/content). Resolved once here, at build time.
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const snapshot = await getSnapshot();
  // Links into sections the snapshot hides are dropped (hiddenAnchors, sections.ts).
  const hidden = hiddenAnchors(snapshot);
  const nav = resolveNav(snapshot.nav, undefined, hidden);
  // Footer groups (contract v1.3), by the nav's rules (src/lib/content/footer.ts).
  // Provided only when they differ from the built-in footer, so an unpublished
  // build's tree and flight data stay as they were.
  const footer = resolveFooter(snapshot.footer, hidden);
  const withFooter = (node: React.ReactNode) =>
    footer === BUILTIN_FOOTER ? node : <FooterProvider footer={footer}>{node}</FooterProvider>;
  return (
    <html lang="en" className="no-js clayspace-light" data-scroll-behavior="smooth" suppressHydrationWarning={true}>
      <body suppressHydrationWarning={true} className="tp-magic-cursor">
        <JsonLd data={organizationSchema()} />
        <AppProvider>
          <NavProvider nav={nav}>
            {withFooter(
            <Wrapper>
              <HashScroll />
              <VideoProvider>
                  {children}
              </VideoProvider>
              <GlobalVideoModal />
            </Wrapper>
            )}
          </NavProvider>
          <Analytics />
        </AppProvider>
      </body>
    </html>
  );
}