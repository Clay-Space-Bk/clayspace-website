import path from "node:path";
import type { NextConfig } from "next";

// A GitHub Pages project site serves from /<repo>/, not from the domain root.
// The production build for www.clayspacebk.com must stay root-relative, so the
// base path is opt-in via an env var rather than baked into the config:
//     PAGES_BASE_PATH=/<repo-name> npm run build
const basePath = process.env.PAGES_BASE_PATH || "";

const nextConfig: NextConfig = {
  turbopack: {},
  // Sass resolves bare specifiers against its load paths, and does not read a
  // package's `exports` map. Adding node_modules lets the brand layer pull the
  // shared token package with `@use '@clayspace/tokens/dist/tokens.scss'`
  // instead of a ../../ walk out of src/app.
  sassOptions: { loadPaths: [path.join(process.cwd(), "node_modules")] },
  ...(basePath ? { basePath, assetPrefix: basePath } : {}),
  // The site ships as a static export everywhere except where src/proxy.ts has
  // to run: on Vercel (VERCEL=1) and in `next dev`, Next serves it so the
  // pre-launch admin gate works. Every page is still prerendered either way,
  // and the export build keeps failing if anything incompatible is added
  // (route handlers, server actions, dynamic segments). Exports are NOT gated:
  // after launch (SITE_PUBLIC=1) the proxy still guards /admin/*, so production
  // must stay on this server build — an export would serve /admin/ to anyone.
  output: process.env.VERCEL || process.env.NODE_ENV === "development" ? undefined : "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
