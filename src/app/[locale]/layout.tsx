import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import '../globals.css';
import { CompareTray } from '@/components/Compare';
import LangSwitch from '@/components/LangSwitch';
import NavMenu from '@/components/NavMenu';
import { getCatalog } from '@/lib/catalog';
import { formatDate, getT, isLocale } from '@/lib/i18n';
import { LOCALES } from '@/lib/locales';

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

// 네 언어의 경로를 빌드할 때 미리 만든다. 검색어처럼 요청마다 달라지는 값이 없는 화면(홈, 학습 등)은 정적으로 제공된다.
export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return {
    title: { default: `Axioth Ontology Hub — ${t('site.tagline')}`, template: '%s — Axioth Ontology Hub' },
    description: t('site.description'),
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}`])) },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [t, cat] = await Promise.all([getT(locale), getCatalog()]);
  const nav = [['map', 'nav.map'], ['lab', 'nav.lab'], ['examples', 'nav.examples'], ['learn', 'nav.learn']];
  const catalogue = [
    { href: `/${locale}/ontologies`, label: t('nav.allOntologies'), note: t('nav.allOntologies.note') },
    { href: `/${locale}/publications`, label: t('nav.publications'), note: t('nav.publications.note') },
    { href: `/${locale}/tools`, label: t('nav.tools'), note: t('nav.tools.note') },
  ];
  return (
    <html lang={locale}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Sans+KR:wght@400;500;600;700&family=IBM+Plex+Sans+JP:wght@400;500;600;700&display=swap" />
      </head>
      <body>
        <header className="site-head">
          <div className="wrap">
            <Link className="brand" href={`/${locale}`} aria-label="Axioth Ontology Hub">
              <svg width="20" height="20" viewBox="0 0 22 22" aria-hidden="true"><path d="M11 3L19 18H3z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><circle cx="11" cy="3" r="2.6" fill="currentColor" /><circle cx="19" cy="18" r="2.6" fill="currentColor" /><circle cx="3" cy="18" r="2.6" fill="currentColor" /></svg>
              <span className="brand-a">axioth</span>
              <span className="brand-sep" aria-hidden="true">/</span>
              <span className="brand-b">Ontology Hub</span>
            </Link>
            <nav className="nav" aria-label={t('nav.label')}>
              <NavMenu label={t('nav.ontologies')} items={catalogue} />
              {nav.map(([path, key]) => <Link key={path} href={`/${locale}/${path}`}>{t(key)}</Link>)}
            </nav>
            <Suspense><LangSwitch locale={locale} label={t('nav.language')} /></Suspense>
          </div>
        </header>
        <main>{children}</main>
        <footer className="site-foot">
          <div className="wrap">
            <p className="brand" style={{ marginBottom: 14 }}><span className="brand-a">axioth</span><span className="brand-sep" aria-hidden="true">/</span><span className="brand-b">Ontology Hub</span></p>
            <p>{t('footer.sources', { date: formatDate(cat.generatedAt, locale) })} {cat.sources.filter((s) => s.url).map((s, i) => <span key={s.id}>{i > 0 && ', '}<a href={s.url!} rel="noopener noreferrer">{s.label}</a></span>)}</p>
            <p>{t('footer.disclaimer')}</p>
          </div>
        </footer>
        <CompareTray locale={locale} text={t('compare.tray', { count: '{count}' })} go={t('compare.go')} clear={t('compare.clear')} needTwo={t('compare.needTwo')} />
      </body>
    </html>
  );
}
