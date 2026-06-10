import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/checkout/success', '/checkout/cancelled'],
      },
    ],
    sitemap: 'https://tarjiha.com/sitemap.xml',
  };
}
