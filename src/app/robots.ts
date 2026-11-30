import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

// 검색엔진과 AI 검색 수집기 모두에 공개 화면을 허용한다. API와 비교·검색 결과 화면은 색인 대상이 아니다.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/api/', '/*/compare'] },
      { userAgent: ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended', 'CCBot'], allow: '/', disallow: ['/api/'] },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
