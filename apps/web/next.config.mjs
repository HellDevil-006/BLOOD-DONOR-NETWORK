/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@blood-donor/shared'],
  async rewrites() {
    const rawTarget = process.env.API_INTERNAL_URL;
    if (!rawTarget) return [];
    const target = rawTarget.startsWith('http') ? rawTarget : `http://${rawTarget}`;
    return [
      {
        source: '/api/v1/:path*',
        destination: `${target}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
