/* --------------------------------------------------------------------------
   The site-wide metadata defaults, shared by the root layout and by per-page
   SEO overrides (src/lib/content/seo.ts). A page that sets openGraph or
   twitter replaces the layout's object whole, so an override has to restate
   these defaults — this module is where both read them from.
   -------------------------------------------------------------------------- */

export const SITE = "https://www.clayspacebk.com";

export const BLURB =
  "Clay Space is a community ceramic center in Greenpoint, Brooklyn — pottery classes, workshops, kids camps, memberships, a shop, and a café.";

export const SOCIAL_TITLE = "Clay Space — ceramic center in Greenpoint, Brooklyn";

export const DEFAULT_SOCIAL_IMAGE = {
  url: "/assets/img/clayspace/og-default.jpg",
  width: 1200,
  height: 630,
  alt: "The Clay Space storefront on Calyer Street at dusk",
};

export const OPEN_GRAPH_BASE = {
  type: "website",
  siteName: "Clay Space",
  locale: "en_US",
} as const;
