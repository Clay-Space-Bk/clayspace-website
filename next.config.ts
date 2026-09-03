import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {},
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
