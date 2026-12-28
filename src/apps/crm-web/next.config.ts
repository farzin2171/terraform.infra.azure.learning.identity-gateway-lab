import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build a self-contained server in .next/standalone with only the packages it
  // needs, so Azure does not have to run `npm install`.
  output: "standalone",
  outputFileTracingRoot: import.meta.dirname,

  // We don't use image optimisation, so finish-standalone.mjs can remove its library.
  images: { unoptimized: true },
};

export default nextConfig;
