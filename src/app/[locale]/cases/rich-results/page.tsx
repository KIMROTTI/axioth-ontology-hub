import type { Metadata } from 'next';
import SnippetApp from '@/components/SnippetApp';
import { isLocale } from '@/lib/i18n';
import { pageMeta, WRITTEN_LOCALES } from '@/lib/site';
import { pageContext } from '@/lib/view';
import { TEXT } from '../../../../../content/demos/snippet';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const T = TEXT[locale === 'ko' ? 'ko' : 'en'];
  return pageMeta({ locale, path: '/cases/rich-results', title: T.product, description: T.purpose, locales: WRITTEN_LOCALES });
}
export default async function RichResults({ params }: Props) {
  const { locale } = await pageContext(params);
  return <div className="wrap"><SnippetApp locale={locale} /></div>;
}
