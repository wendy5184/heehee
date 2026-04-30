/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['sharp', 'playwright', 'playwright-core', '@prisma/client'],
  },
}

module.exports = nextConfig
