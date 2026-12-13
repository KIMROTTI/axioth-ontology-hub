import SiteAnalytics from '@/components/SiteAnalytics';
import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import '../globals.css';
import { CompareTray } from '@/components/Compare';
import LangSwitch from '@/components/LangSwitch';
import ThemeToggle from '@/components/ThemeToggle';
import NavMenu from '@/components/NavMenu';
import { getCatalog } from '@/lib/catalog';
import { formatDate, getT, isLocale } from '@/lib/i18n';
import { LOCALES } from '@/lib/locales';
import { PAGE_NAV } from '../../../content/pages';
import { CONTACT_EMAIL, REPO_URL, SITE_NAME, SITE_URL, WORKSPACE_URL } from '@/lib/site';

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

// 네 언어의 경로를 빌드할 때 미리 만든다. 검색어처럼 요청마다 달라지는 값이 없는 화면(홈, 학습 등)은 정적으로 제공된다.
// 브라우저 주소창의 색을 화면 바탕색에 맞춘다(기기의 밝기 설정을 따른다).
export const viewport: Viewport = {
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' }],
};

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `${SITE_NAME} — ${t('site.tagline')}`, template: `%s — ${SITE_NAME}` },
    description: t('site.description'),
    applicationName: SITE_NAME,
    authors: [{ name: 'axioth', url: REPO_URL }],
    keywords: ['ontology', 'vocabulary', 'RDF', 'OWL', 'SKOS', 'SHACL', 'SPARQL', 'knowledge graph', 'linked data', '온톨로지', 'オントロジー', '本体'],
    openGraph: { siteName: SITE_NAME, type: 'website' },
    twitter: { card: 'summary_large_image' },
    formatDetection: { telephone: false },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [t, cat] = await Promise.all([getT(locale), getCatalog()]);
  // 메뉴는 목적으로 나눈다. 만들기는 내 것을 넣어 돌리는 도구로 작업 순서(질문 → 초안 → 분석)를 따르고,
  // 사례는 남이 만든 것(데모 두 개는 메뉴에서 빼고 블로그·사이트맵으로 닿는다), 배우기는 읽을거리다(용어집은 강좌 화면에서 연결). 주소도 묶음을 따른다(/make/…, /cases/…, /learn/…).
  const L = (path: string) => `/${locale}${path}`;
  const make = [
    { href: L('/make/flow'), label: t('nav.make.flow'), note: t('nav.make.flowNote') },
    { href: L('/make/questions'), label: t('nav.make.questions'), note: t('nav.make.questionsNote') },
    { href: L('/make/from-data'), label: t('dt.title'), note: t('nav.make.fromData') },
    { href: L('/make/board'), label: t('nav.make.board'), note: t('nav.make.boardNote') },
    { href: L('/make/check'), label: t('lab.title'), note: t('nav.make.checkNote') },
    { href: L('/mcp'), label: t('nav.make.mcp'), note: t('nav.make.mcpNote') },
  ];
  const learn = [
    { href: L('/learn'), label: t('nav.learn'), note: t('nav.learn.note') },
    { href: L('/blog'), label: t('blog.title'), note: t('nav.blog.note') },
  ];
  const catalogue = [
    { href: `/${locale}/ontologies`, label: t('nav.allOntologies'), note: t('nav.allOntologies.note') },
    { href: `/${locale}/publications`, label: t('nav.publications'), note: t('nav.publications.note') },
    { href: `/${locale}/tools`, label: t('nav.tools'), note: t('nav.tools.note') },
  ];
  return (
    <html lang={locale} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* 고른 밝기를 첫 그림 전에 적용한다. 늦으면 밝은 화면이 잠깐 보였다가 어두워진다. */}
        <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}" }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Sans+KR:wght@400;500;600;700&family=IBM+Plex+Sans+JP:wght@400;500;600;700&display=swap" />
      </head>
      <body>
        <a className="skip" href="#main">{t('nav.skip')}</a>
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
              <NavMenu label={t('nav.make')} items={make} />
              <Link href={L('/cases')}>{t('nav.cases')}</Link>
              <Link href={L('/map')}>{t('nav.map')}</Link>
              <NavMenu label={t('nav.learnMenu')} items={learn} />
              <a href={WORKSPACE_URL} rel="noreferrer">{t('nav.login')}</a>
            </nav>
            <Suspense><LangSwitch locale={locale} label={t('nav.language')} /></Suspense>
            <ThemeToggle toDark={t('nav.theme.toDark')} toLight={t('nav.theme.toLight')} />
          </div>
        </header>
        <main id="main">{children}</main>
        <footer className="site-foot">
          <div className="wrap">
            <p className="brand" style={{ marginBottom: 14 }}><span className="brand-a">axioth</span><span className="brand-sep" aria-hidden="true">/</span><span className="brand-b">Ontology Hub</span></p>
            <p>{t('footer.sources', { date: formatDate(cat.generatedAt, locale) })} {cat.sources.filter((s) => s.url).map((s, i) => <span key={s.id}>{i > 0 && ', '}<a href={s.url!} rel="noopener noreferrer">{s.label}</a></span>)}</p>
            <p>{t('footer.disclaimer')}</p>
            <p className="foot-links">
              <Link href={`/${locale}/about`}>{PAGE_NAV[locale].about}</Link>
              <Link href={`/${locale}/blog`}>{t('blog.title')}</Link>
              <a href={REPO_URL} rel="noopener noreferrer"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 .2a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.93-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.88.87 2.33.66.07-.52.28-.87.5-1.07-1.77-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.19c0 .21.15.46.55.38A8 8 0 0 0 8 .2z" /></svg>{t('footer.github')}</a>
              <a href={`mailto:${CONTACT_EMAIL}`}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.3"><rect x="1.5" y="3" width="13" height="10" rx="1.5" /><path d="M2 4l6 5 6-5" /></svg>{t('footer.contact')}: {CONTACT_EMAIL}</a>
            </p>
          </div>
        </footer>
        <CompareTray locale={locale} text={t('compare.tray', { count: '{count}' })} go={t('compare.go')} clear={t('compare.clear')} needTwo={t('compare.needTwo')} />
        <SiteAnalytics />
      </body>
    </html>
  );
}
