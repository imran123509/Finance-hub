/** @type {import('next').NextConfig} */
const nextConfig = {
  // Required for the Render Dockerfile.render — emits a self-contained
  // .next/standalone build that the production image runs as `node server.js`.
  output: 'standalone',
  reactStrictMode: true,
  swcMinify: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },

  env: {
    NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001/api',
    NEXT_PUBLIC_WS_URL: process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3002',
  },
};

module.exports = nextConfig;
