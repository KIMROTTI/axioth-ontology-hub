import type { Metadata } from 'next';
import Link from 'next/link';
import { getCatalog, norm, PUB_RELATIONS } from '@/lib/catalog';
import { getT, isLocale } from '@/lib/i18n';
import { pageMeta } from '@/lib/site';
import { CatalogueTabs, Pager, pageContext, qs } from '@/lib/view';

type SP = { q?: string; kind?: string; page?: string };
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
  return pageMeta({ locale, path: '/publications', title: t('nav.publications'), description: t('meta.publications', { count: cat.publications.length }), noindex: filtered });
}

export default async function Publications({ params, searchParams }: Props) {
  const { locale, t, cat } = await pageContext(params);
  const sp = await searchParams;
  const q = norm((sp.q || '').slice(0, 200));
  const linked = new Map<string, string[]>();
  for (const r of cat.relations) if (PUB_RELATIONS.includes(r.type)) linked.set(r.from, [...(linked.get(r.from) || []), r.to]);
  const list = cat.publications
    .filter((p) => (!sp.kind || p.kind === sp.kind) && (!q || norm(p.title).includes(q) || norm(p.doi || '').includes(q) || norm(p.authors.join(' ')).includes(q) || (linked.get(`pub:${p.slug}`) || []).some((s) => norm(cat.bySlug.get(s)?.name || '').includes(q) || s === q)))
    .sort((a, b) => (b.year || 0) - (a.year || 0) || a.title.localeCompare(b.title));
  const pages = Math.max(1, Math.ceil(list.length / PER));
  const page = Math.min(pages, Math.max(1, Number(sp.page) || 1));
  return (
    <div className="wrap">
      <div style={{ paddingTop: 28 }}><CatalogueTabs locale={locale} t={t} current="publications" /></div>
      <div className="page-head" style={{ paddingTop: 28 }}><h1>{t('nav.publications')}</h1><p>{t('publications.lede')}</p></div>
      <form className="filters" role="search">
        <label style={{ flex: '1 1 260px' }}>{t('search.label')}<input type="search" name="q" defaultValue={sp.q || ''} placeholder={t('publications.placeholder')} /></label>
        <label>{t('field.kind')}<select name="kind" defaultValue={sp.kind || ''}><option value="">{t('filter.all')}</option><option value="paper">{t('kind.paper')}</option><option value="standard">{t('kind.standard')}</option></select></label>
        <button className="btn" type="submit">{t('search.submit')}</button>
      </form>
      <p className="small muted" aria-live="polite">{t('search.count', { count: list.length })}</p>
      {list.length === 0 ? <div className="empty"><strong>{t('search.noResults')}</strong></div> : (
        <ul className="rows">
          {list.slice((page - 1) * PER, page * PER).map((p) => (
            <li key={p.slug}>
              <div>
                <h3 lang="en"><Link href={`/${locale}/publications/${p.slug}`}>{p.title}</Link></h3>
                <p className="small muted" style={{ margin: '2px 0 6px' }}>{[p.authors.slice(0, 3).join(', ') + (p.authors.length > 3 ? ' et al.' : ''), p.venue, p.year].filter(Boolean).join(' · ') || t('publications.noBiblio')}</p>
                <div className="tags">{(linked.get(`pub:${p.slug}`) || []).map((s) => <Link key={s} className="tag" href={`/${locale}/ontologies/${s}`}>{cat.bySlug.get(s)?.prefix}</Link>)}{p.about === 'catalog-design' && <span className="tag">{t('publications.catalogDesign')}</span>}</div>
              </div>
              <div className="side"><span className="tag">{t(`kind.${p.kind}`)}</span><span>{t(`basis.${p.verifiedBy}`)}</span></div>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pages={pages} t={t} href={(n) => `/${locale}/publications${qs({ ...sp, page: n })}`} />
    </div>
  );
}
