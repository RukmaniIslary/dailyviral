import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://mmsvault.site';
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/post/', '/category/', '/trending', '/latest', '/search'],
        disallow: ['/admin/', '/api/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
