import 'server-only';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { getCatalog, getTermIndex, isFlagged, type Resource, type Upkeep } from './catalog';
import { domainColor } from './domains';
import { getT, isLocale, type T } from './i18n';
import type { Locale } from './locales';
import { notFound } from 'next/navigation';

export async function pageContext(params: Promise<{ locale: string }>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [t, cat] = await Promise.all([getT(locale), getCatalog()]);
  return { locale: locale as Locale, t, cat };
}

export const domainLabel = (t: T, code: string) => t(`domain.${code}`) || code.replace(/-/g, ' ');
export const or = (t: T, key: string, fallback: string) => t(key) || fallback;

export function ResourceTags({ r, t, pubCount, up }: { r: Resource; t: T; pubCount?: number; up?: Upkeep }) {
  return (
    <div className="tags">
      <span className="tag"><span className="dot" style={{ background: domainColor(r.domain) }} />{domainLabel(t, r.domain)}</span>
      <span className="tag">{t(`kind.${r.kind}`)}</span>
      {isFlagged(r) && <span className="tag warn">{or(t, `status.${r.status}`, r.status)}</span>}
      {r.check.status === 'parsed' ? <span className="tag ok">{t('check.parsed')}</span> : r.check.status === 'failed' ? <span className="tag warn">{t('check.failed')}</span> : null}
      {r.license ? <span className="tag">{t('license.stated')}</span> : <span className="tag warn">{t('resource.licenseUnknown')}</span>}
      {r.repository && <span className="tag">{t('has.repository')}</span>}
      {pubCount ? <span className="tag">{t('has.publications', { count: pubCount })}</span> : null}
      {up && (up.level === 'recent' || up.level === 'archived') && <span className={`tag ${up.level === 'recent' ? 'ok' : 'warn'}`}>{t(`upkeep.${up.level}`)}</span>}
    </div>
  );
}

// 사이트 해설(한국어 초안)과 원문 설명을 구분해 보여 준다. 다른 언어에서는 원문만 표시한다.
export function Description({ r, t, locale, clamp }: { r: Resource; t: T; locale: Locale; clamp?: boolean }) {
  const ko = locale === 'ko' && r.summaryKo;
  if (clamp) return <p className="desc" lang={ko ? 'ko' : 'en'}>{ko || r.description || t('resource.noDescription')}</p>;
  return (
    <>
      {ko && <p className="lead">{r.summaryKo} <span className="tag cand small">{t('translation.aiDraft')}</span></p>}
      {r.description ? (
        <p className="original" lang="en"><span className="src" lang={locale}>{t('resource.originalFrom', { source: t(`basis.${r.descriptionSource}`) })}</span>{r.description}</p>
      ) : !ko ? <p className="muted">{t('resource.noDescription')}</p> : null}
    </>
  );
}

export function Pager({ page, pages, href, t }: { page: number; pages: number; href: (p: number) => string; t: T }) {
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label={t('pager.label')}>
      {page > 1 ? <Link className="btn ghost sm" href={href(page - 1)}>{t('pager.prev')}</Link> : null}
      <span className="small muted">{t('pager.of', { page, pages })}</span>
      {page < pages ? <Link className="btn ghost sm" href={href(page + 1)}>{t('pager.next')}</Link> : null}
    </nav>
  );
}

export function qs(params: Record<string, string | number | undefined | null>): string {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '' && !(k === 'page' && Number(v) === 1)) u.set(k, String(v));
  const s = u.toString();
  return s ? `?${s}` : '';
}

export function Ext({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} rel="noopener noreferrer">{children}</a>;
}

// 온톨로지·논문·저장소가 한 묶음임을 보여 주는 탭. 개수는 실제 데이터에서 센다.
export async function CatalogueTabs({ locale, t, current }: { locale: Locale; t: T; current: 'ontologies' | 'terms' | 'publications' | 'tools' }) {
  const cat = await getCatalog();
  const repos = new Set(cat.resources.filter((r) => r.repository).map((r) => r.repository!.replace(/\/$/, ''))).size;
  const tabs = [
    ['ontologies', t('nav.allOntologies'), cat.resources.length],
    ['terms', t('nav.terms'), await getTermIndex().then((x) => x.names ?? x.sorted.length)],
    ['publications', t('nav.publications'), cat.publications.length],
    ['tools', t('nav.tools'), repos],
  ] as const;
  return (
    <nav className="tabs section-tabs" aria-label={t('nav.sectionTabs')}>
      {tabs.map(([path, label, n]) => (
        <Link key={path} href={`/${locale}/${path}`} aria-current={path === current ? 'page' : undefined}>{label}<span className="mono">{n.toLocaleString(locale)}</span></Link>
      ))}
    </nav>
  );
}

// 만들기 도구 세 화면을 작업 순서대로 오가는 탭. 순서대로 써야 하는 것은 아니지만 권하는 순서라서 번호를 붙인다.
export function MakeSteps({ locale, t, current }: { locale: Locale; t: T; current: 'questions' | 'from-data' | 'check' | 'board' }) {
  // 질문 보드는 질문을 만든 바로 다음 단계다: 만든 질문으로 범위를 본다.
  const tabs = [['questions', t('nav.make.questions')], ['board', t('qb.title')], ['from-data', t('dt.title')], ['check', t('lab.title')]] as const;
  return (
    <nav className="tabs section-tabs" aria-label={t('nav.make')}>
      {tabs.map(([k, label], i) => <Link key={k} href={`/${locale}/make/${k}`} aria-current={k === current ? 'page' : undefined}><span className="mono">{i + 1}</span>{label}</Link>)}
    </nav>
  );
}

// 사례 화면들(실제 활용 사례, 데모 두 개)을 오가는 탭.
export function CaseTabs({ locale, t, current }: { locale: Locale; t: T; current: 'real' | 'med' | 'plant' }) {
  const tabs = [['real', '', t('nav.cases.real')], ['med', '/medication-safety', t('sim.title')], ['plant', '/plant-monitor', t('fac.title')]] as const;
  return (
    <nav className="tabs section-tabs" aria-label={t('nav.cases')}>
      {tabs.map(([k, path, label]) => <Link key={k} href={`/${locale}/cases${path}`} aria-current={k === current ? 'page' : undefined}>{label}</Link>)}
    </nav>
  );
}

// 분야별 기본 세트의 칩. 분야 안에서 몇 개의 온톨로지가 그것을 기반으로 삼는지 함께 적는다.
export async function KitChips({ items, locale, t }: { items: { slug: string; users: number }[]; locale: Locale; t: T }) {
  const cat = await getCatalog();
  return (
    <ul className="kit-chips">
      {items.map((x) => {
        const r = cat.bySlug.get(x.slug);
        return r ? <li key={x.slug}><Link href={`/${locale}/ontologies/${x.slug}`}><span className="mono">{r.prefix}</span> <span lang="en">{r.name}</span></Link><span className="small muted">{t('kits.users', { count: x.users })}</span></li> : null;
      })}
    </ul>
  );
}

// 클래스 그래프(TermGraph)에 넘기는 문구. 온톨로지 상세와 분석 도구가 함께 쓴다.
export function graphStrings(t: T): Record<string, string> {
  const keys = ['pick', 'parents', 'children', 'outgoing', 'incoming', 'noDefinition', 'original', 'zoomIn', 'zoomOut', 'reset', 'structure', 'network', 'focus', 'showAll', 'attributes', 'collapse', 'laying', 'legendGen', 'legendProp', 'legendGroup', 'legendSub', 'legendExt', 'close', 'full', 'exitFull', 'freeProps', 'legendRows', 'legendUnion', 'legendQ'];
  return { ...Object.fromEntries(keys.map((k) => [k, t(`graph.${k}`)])), none: t('common.none'), save: t('graph.save', { format: '{format}' }), expand: t('graph.expand', { count: '{count}' }) };
}
