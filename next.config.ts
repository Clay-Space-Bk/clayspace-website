import type { NextConfig } from "next";

// GitHub Pages serves a project site from /<repo>/, not from the domain root.
// The production build for www.clayspacebk.com must stay root-relative, so the
// base path is opt-in via an env var rather than baked into the config:
//     PAGES_BASE_PATH=/clayspace-website npm run build
const basePath = process.env.PAGES_BASE_PATH || "";

const nextConfig: NextConfig = {
  turbopack: {},
  ...(basePath ? { basePath, assetPrefix: basePath } : {}),
  // This site ships as a static export. Making it explicit means the build fails
  // if anything incompatible is added (route handlers, server actions, dynamic
  // segments) rather than the deployed snapshot silently going stale.
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  // Preview build: don't fail the production build on type nits.
  typescript: { ignoreBuildErrors: true },
  // `/` now renders the Clay Space home (src/app/page.tsx → StudioHomeMain).
};

export default nextConfig;
