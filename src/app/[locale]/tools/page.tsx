import type { Metadata } from 'next';
import Link from 'next/link';
import { getCatalog, BASIS_OF, norm, repoName, type Resource } from '@/lib/catalog';
import { formatDate, getT, isLocale } from '@/lib/i18n';
import { pageMeta } from '@/lib/site';
import { CatalogueTabs, Pager, pageContext, qs } from '@/lib/view';

type SP = { q?: string; page?: string };
type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SP> };
const PER = 30;
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  // 검색·필터·쪽 번호가 붙은 화면은 색인하지 않고 기본 목록을 대표 주소로 둔다.
  const cat = await getCatalog();
  const sp = await searchParams;
  const filtered = Object.entries(sp).some(([k, v]) => v && !(k === 'page' && Number(v) <= 1));
  return pageMeta({ locale, path: '/tools', title: t('nav.tools'), description: t('meta.tools', { count: new Set(cat.resources.filter((r) => r.repository).map((r) => r.repository)).size }), noindex: filtered });
}

export default async function Tools({ params, searchParams }: Props) {
  const { locale, t, cat } = await pageContext(params);
  const sp = await searchParams;
  const q = norm((sp.q || '').slice(0, 200));
  const repos = new Map<string, Resource[]>();
  for (const r of cat.resources) if (r.repository) repos.set(r.repository.replace(/\/$/, ''), [...(repos.get(r.repository.replace(/\/$/, '')) || []), r]);
  const list = [...repos].filter(([url, rs]) => !q || norm(url).includes(q) || rs.some((r) => norm(r.name).includes(q) || norm(r.prefix) === q)).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const pages = Math.max(1, Math.ceil(list.length / PER));
  const page = Math.min(pages, Math.max(1, Number(sp.page) || 1));
  return (
    <div className="wrap">
      <div style={{ paddingTop: 28 }}><CatalogueTabs locale={locale} t={t} current="tools" /></div>
      <div className="page-head" style={{ paddingTop: 28 }}><h1>{t('nav.tools')}</h1><p>{t('tools.lede')}</p></div>
      <p className="notice">{t('tools.scope')}{cat.repos && Object.keys(cat.repos).length > 0 ? ` ${t('repo.note')}` : ''}</p>
      <form className="filters" role="search">
        <label style={{ flex: '1 1 260px' }}>{t('search.label')}<input type="search" name="q" defaultValue={sp.q || ''} placeholder={t('tools.placeholder')} /></label>
        <button className="btn" type="submit">{t('search.submit')}</button>
      </form>
      <p className="small muted" aria-live="polite">{t('search.count', { count: list.length })}</p>
      {list.length === 0 ? <div className="empty"><strong>{t('search.noResults')}</strong></div> : (
        <ul className="rows">
          {list.slice((page - 1) * PER, page * PER).map(([url, rs]) => (
            <li key={url}>
              <div>
                <h3><a className="mono" href={url} rel="noopener noreferrer">{repoName(url)}</a></h3>
                {cat.repos?.[url]?.description && <p className="desc" lang="en" style={{ margin: '2px 0 4px' }}>{cat.repos[url].description}</p>}
                <p className="small muted" style={{ margin: '2px 0 6px' }}>{[t('tools.serves', { count: rs.length }), cat.repos?.[url]?.license ? t('repo.license', { license: cat.repos[url].license! }) : null, cat.repos?.[url]?.pushedAt ? t('repo.pushed', { date: formatDate(cat.repos[url].pushedAt, locale) }) : null, cat.repos?.[url]?.archived ? t('repo.archived') : null].filter(Boolean).join(' · ')}</p>
                <div className="tags">{rs.slice(0, 12).map((r) => <Link key={r.slug} className="tag" href={`/${locale}/ontologies/${r.slug}`}>{r.prefix} · <span lang="en">{r.name.slice(0, 40)}</span></Link>)}{rs.length > 12 && <span className="tag">{t('tree.more', { count: rs.length - 12 })}</span>}</div>
              </div>
              <div className="side"><span className="tag">{t('rel.official_source_of')}</span><span>{t(`basis.${BASIS_OF[rs[0].source]}`)}</span></div>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pages={pages} t={t} href={(n) => `/${locale}/tools${qs({ ...sp, page: n })}`} />
    </div>
  );
}
