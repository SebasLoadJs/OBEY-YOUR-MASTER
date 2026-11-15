import path from "node:path";
import type { NextConfig } from "next";

const BACKEND_ORIGIN = process.env.OBEY_DASHBOARD_ORIGIN || "http://127.0.0.1:3002";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${BACKEND_ORIGIN}/api/:path*` },
      { source: "/socket.io/:path*", destination: `${BACKEND_ORIGIN}/socket.io/:path*` },
      { source: "/login", destination: `${BACKEND_ORIGIN}/login` },
      { source: "/auth/:path*", destination: `${BACKEND_ORIGIN}/auth/:path*` },
      { source: "/logout", destination: `${BACKEND_ORIGIN}/logout` },
      { source: "/dashboard/:path*", destination: `${BACKEND_ORIGIN}/dashboard/:path*` },
      { source: "/health", destination: `${BACKEND_ORIGIN}/health` },
    ];
  },
};

export default nextConfig;
