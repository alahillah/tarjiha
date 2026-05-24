import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@tarjiha/supabase'],
};

initOpenNextCloudflareForDev();

export default nextConfig;
