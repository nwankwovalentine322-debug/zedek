/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@zedek/shared'],
  images: { unoptimized: true },
}
module.exports = nextConfig
