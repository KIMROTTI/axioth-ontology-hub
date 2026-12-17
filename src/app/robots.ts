import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

// 공개 화면을 읽을 수 있게 하고, 비교·검색 결과 화면은 각 페이지의 noindex로 색인에서 뺀다.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: '/api/' },
      { userAgent: ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended', 'CCBot'], allow: '/', disallow: ['/api/'] },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
