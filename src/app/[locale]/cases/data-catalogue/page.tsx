import type { Metadata } from 'next';
import OpenCatApp from '@/components/OpenCatApp';
import { isLocale } from '@/lib/i18n';
import { pageMeta, WRITTEN_LOCALES } from '@/lib/site';
import { pageContext } from '@/lib/view';
import { TEXT } from '../../../../../content/demos/opencat';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const T = TEXT[locale === 'ko' ? 'ko' : 'en'];
  return pageMeta({ locale, path: '/cases/data-catalogue', title: T.product, description: T.purpose, locales: WRITTEN_LOCALES });
}
export default async function DataCatalogue({ params }: Props) {
  const { locale } = await pageContext(params);
  return <div className="wrap"><OpenCatApp locale={locale} /></div>;
}
