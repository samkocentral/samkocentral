import { imageHosts } from './image-hosts.config.mjs';

/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  productionBrowserSourceMaps: false,
  distDir: process.env.DIST_DIR || '.next',

  experimental: {
    cpus: 1,
    workerThreads: false,
  },

  typescript: {
    ignoreBuildErrors: true,
  },

  eslint: {
    ignoreDuringBuilds: true,
  },

  images: {
    remotePatterns: imageHosts,
    minimumCacheTTL: 60,
    qualities: [75, 85, 100],
  },

  async redirects() {
    return [
      {
        source: '/property-hub',
        destination: '/settings?tab=cms-property-hub',
        permanent: false,
      },
    ];
  },
};
export default nextConfig;