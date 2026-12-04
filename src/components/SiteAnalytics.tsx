'use client';
// Vercel Web Analytics(방문)와 Speed Insights(실제 방문자의 체감 속도). 둘 다 쿠키를 쓰지 않는다.
// 실험실의 ?url= 처럼 사용자가 넣은 값이 담길 수 있으므로 쿼리 문자열과 # 뒤는 빼고 경로만 보낸다
// (붙여 넣은 파일은 원래 # 뒤에만 있어 서버로 가지 않는다).
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';

const strip = <T extends { url: string }>(e: T): T => ({ ...e, url: e.url.replace(/[?#].*$/, '') });

export default function SiteAnalytics() {
  return (
    <>
      <Analytics beforeSend={strip} />
      <SpeedInsights beforeSend={strip} />
    </>
  );
}
