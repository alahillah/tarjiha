import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@tarjiha/supabase'],
};

// Dev-only: provides Cloudflare bindings to `next dev`. Guarded so production
// builds don't need the platform-specific workerd binary.
if (process.env.NODE_ENV === 'development') {
  initOpenNextCloudflareForDev();
}

export default nextConfig;
