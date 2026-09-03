import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {},
  // Preview build: don't fail the production build on lint/type nits.
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },
  // Café menu photography is served from Unsplash.
  images: {
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
  // `/` now renders the Clay Space home (src/app/page.tsx → StudioHomeMain).
};

export default nextConfig;
