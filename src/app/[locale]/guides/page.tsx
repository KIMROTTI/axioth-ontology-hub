import type { Metadata } from 'next';
import Link from 'next/link';
import { GUIDES, OTHER_GUIDES } from '../../../../content/guides';
import { isLocale, getT } from '@/lib/i18n';
import { LOCALE_NAMES } from '@/lib/locales';
import { breadcrumb, JsonLd, pageMeta, WRITTEN_LOCALES } from '@/lib/site';
import { pageContext } from '@/lib/view';

// 가이드 목록. 글은 content/guides.ts에 있다.
type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/guides', title: t('guides.title'), description: t('guides.lede'), locales: WRITTEN_LOCALES });
}

export default async function Guides({ params }: Props) {
  const { locale, t } = await pageContext(params);
  const lang = locale === 'ko' ? 'ko' : 'en';
  return (
    <div className="wrap">
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('guides.title'), `/${locale}/guides`]])} />
      <div className="page-head"><h1>{t('guides.title')}</h1><p>{t('guides.lede')}</p></div>
      {locale !== lang && <p className="notice">{t('translation.fallback', { language: LOCALE_NAMES[lang] })}</p>}
      <ul className="guide-list" lang={lang}>
        {GUIDES.map((g) => (
          <li key={g.slug}>
            <Link href={`/${locale}/guides/${g.slug}`}><h2>{g.page[lang].title}</h2><p>{g.page[lang].description}</p></Link>
          </li>
        ))}
        {OTHER_GUIDES.map((g) => (
          <li key={g.href}>
            <Link href={`/${locale}${g.href}`}><h2>{g.title[lang]}</h2><p>{g.note[lang]}</p></Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
