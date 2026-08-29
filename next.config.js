/** @type {import('next').NextConfig} */
const nextConfig = {
  // Ensure server components can use native modules
  experimental: {
    serverComponentsExternalPackages: ['@vercel/sandbox'],
  },
  // Allow iframe sources for preview
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
