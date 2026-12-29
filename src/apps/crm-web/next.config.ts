import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build a self-contained server in .next/standalone with only the packages it
  // needs, so Azure does not have to run `npm install`.
  output: "standalone",
  outputFileTracingRoot: import.meta.dirname,

  // We don't use image optimisation, so finish-standalone.mjs can remove its library.
  images: { unoptimized: true },

  // Keep OpenTelemetry packages external so Next.js does not bundle their dynamic
  // instrumentation hooks; standalone output still copies them into node_modules.
  serverExternalPackages: ["@azure/monitor-opentelemetry", "@opentelemetry/api-logs"],
};

export default nextConfig;
