import type { Metadata } from 'next';
import { getT, isLocale } from '@/lib/i18n';
import { pageMeta, SITE_NAME } from '@/lib/site';
import { Home } from './home';

// 홈. 본문은 home.tsx에 있다.
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, title: `${SITE_NAME} — ${t('site.tagline')}`, description: t('site.description'), absoluteTitle: true });
}

export default function Page({ params }: { params: Promise<{ locale: string }> }) {
  return <Home params={params} />;
}
