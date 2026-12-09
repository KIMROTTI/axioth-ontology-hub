import type { Metadata } from 'next';
import { getT, isLocale } from '@/lib/i18n';
import { pageMeta, SITE_NAME } from '@/lib/site';
import { HomeView } from './home-view';

// 홈. 본문은 home-view.tsx에 있다.
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, title: `${SITE_NAME} — ${t('site.tagline')}`, description: t('site.description'), absoluteTitle: true });
}

export default function Home({ params }: { params: Promise<{ locale: string }> }) {
  return <HomeView params={params} />;
}
