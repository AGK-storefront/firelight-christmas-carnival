import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // firebase-admin uses Node APIs and gRPC; keep it out of the server bundle.
  serverExternalPackages: ["firebase-admin"],
};

export default nextConfig;
