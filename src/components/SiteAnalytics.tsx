'use client';
// Vercel Web Analytics: 쿠키 없이 페이지 방문을 센다. 실험실의 ?url= 처럼 사용자가 넣은 값이 담길 수 있으므로
// 쿼리 문자열과 # 뒤는 빼고 경로만 보낸다(붙여 넣은 파일은 원래 # 뒤에만 있어 서버로 가지 않는다).
import { Analytics } from '@vercel/analytics/next';

export default function SiteAnalytics() {
  return <Analytics beforeSend={(e) => ({ ...e, url: e.url.replace(/[?#].*$/, '') })} />;
}
