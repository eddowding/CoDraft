/** @satisfies {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return {
      // Cloudflare consumes this asset rules file during deployment.
      beforeFiles: [{ source: '/_headers', destination: '/_not-found' }],
      afterFiles: [],
      fallback: [],
    }
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
        port: '',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
}

module.exports = nextConfig
