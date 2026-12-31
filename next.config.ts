import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
      ],
    }];
  },
  // Konva's Node.js entry (konva/lib/index-node.js) does `require("canvas")`, a native
  // binding we never actually need — react-konva only runs in the browser here. Point
  // Turbopack at an empty stub instead of trying to resolve the real package.
  turbopack: {
    resolveAlias: {
      canvas: './empty-module.ts',
    },
  },
  // Fallback for `next build --webpack`, in case that path is ever used instead of Turbopack.
  webpack: (config) => {
    config.externals = [...(config.externals ?? []), { canvas: 'canvas' }];
    return config;
  },
};

export default nextConfig;