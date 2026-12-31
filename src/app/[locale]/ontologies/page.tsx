import type { Metadata } from 'next';
import Link from 'next/link';
import { CompareToggle } from '@/components/Compare';
import { getCatalog, getSimilarityIndex, isFlagged, matches, ONTO_RELATIONS, PUB_RELATIONS, upkeep } from '@/lib/catalog';
import { rank, vectorize } from '../../../../scripts/ingest/similarity.mjs';
import { getT, isLocale } from '@/lib/i18n';
import { abs, breadcrumb, JsonLd, pageMeta } from '@/lib/site';
import { CatalogueTabs, Description, domainLabel, KitChips, Pager, pageContext, qs, ResourceTags } from '@/lib/view';
import { getKits } from '@/lib/kits';

type SP = { q?: string; domain?: string; source?: string; def?: string; status?: string; sort?: string; page?: string };
type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SP> };
const PER = 20;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  // 검색·필터·쪽 번호가 붙은 화면은 색인하지 않고 기본 목록을 대표 주소로 둔다.
  const cat = await getCatalog();
  const sp = await searchParams;
  const filtered = Object.entries(sp).some(([k, v]) => v && !(k === 'page' && Number(v) <= 1));
  return pageMeta({ locale, path: '/ontologies', title: t('nav.ontologies'), description: t('meta.ontologies', { count: cat.resources.length }), noindex: filtered });
}

export default async function Ontologies({ params, searchParams }: Props) {
  const { locale, t, cat } = await pageContext(params);
  const sp = await searchParams;
  const q = (sp.q || '').slice(0, 200);
  const pubCount = new Map<string, number>();
  for (const r of cat.relations) if (PUB_RELATIONS.includes(r.type)) pubCount.set(r.to, (pubCount.get(r.to) || 0) + 1);
  const relCount = new Map<string, number>();
  for (const r of cat.relations) if (ONTO_RELATIONS.includes(r.type)) { relCount.set(r.to, (relCount.get(r.to) || 0) + 1); relCount.set(r.from, (relCount.get(r.from) || 0) + 1); }
  let list = cat.resources.map((r) => ({ r, score: matches(r, q) })).filter((x) => x.score > 0);
  if (sp.domain) list = list.filter((x) => x.r.domain === sp.domain);
  if (sp.source) list = list.filter((x) => x.r.source === sp.source);
  if (sp.def === 'parsed') list = list.filter((x) => x.r.check.status === 'parsed');
  if (sp.status === 'active') list = list.filter((x) => !isFlagged(x.r));
  if (sp.status === 'recent') list = list.filter((x) => upkeep(x.r, cat).level === 'recent');
  const collator = new Intl.Collator(locale);
  list.sort((a, b) => (sp.sort === 'name' || !q ? 0 : b.score - a.score) || Number(b.r.source === 'curated') - Number(a.r.source === 'curated') || collator.compare(a.r.name, b.r.name));
  // 문장으로 검색했거나 이름으로 찾은 것이 적으면, 설명이 비슷한 온톨로지를 후보로 덧붙인다.
  let similar: { r: (typeof cat.resources)[number]; score: number; shared: string[] }[] = [];
  if (q.trim() && (q.trim().split(/\s+/).length >= 3 || list.length < 5)) {
    const index = await getSimilarityIndex();
    const found = new Set(list.map((x) => x.r.slug));
    similar = (rank(vectorize(q, index.idf), index.docs, 400) as { id: string; kind: string; score: number; shared: string[] }[])
      .filter((x) => x.kind === 'ontology' && !found.has(x.id))
      .map((x) => ({ r: cat.bySlug.get(x.id)!, score: x.score, shared: x.shared }))
      .filter((x) => x.r && (!sp.domain || x.r.domain === sp.domain) && (!sp.source || x.r.source === sp.source) && (sp.def !== 'parsed' || x.r.check.status === 'parsed') && (sp.status !== 'active' || !isFlagged(x.r)) && (sp.status !== 'recent' || upkeep(x.r, cat).level === 'recent'))
      .slice(0, 10);
  }
  const pages = Math.max(1, Math.ceil(list.length / PER));
  const page = Math.min(pages, Math.max(1, Number(sp.page) || 1));
  const kit = sp.domain && !q && page === 1 ? (await getKits()).byDomain.get(sp.domain) : undefined;
  const domains = [...new Set(cat.resources.map((r) => r.domain))].map((d) => [d, domainLabel(t, d)] as const).sort((a, b) => collator.compare(a[1], b[1]));
  return (
    <div className="wrap ontology-catalog">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'CollectionPage', name: t('nav.ontologies'), url: abs(`/${locale}/ontologies`), description: t('meta.ontologies', { count: cat.resources.length }),
        mainEntity: { '@type': 'ItemList', numberOfItems: list.length, itemListElement: list.slice((page - 1) * PER, page * PER).map(({ r }, i) => ({ '@type': 'ListItem', position: (page - 1) * PER + i + 1, name: r.name, url: abs(`/${locale}/ontologies/${r.slug}`) })) },
      }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('nav.ontologies'), `/${locale}/ontologies`]])} />
      <CatalogueTabs locale={locale} t={t} current="ontologies" />
      <div className="page-head ontology-list-head">
        <h1>{t('nav.ontologies')}</h1>
        <p>{t('ontologies.lede')}</p>
      </div>
      <form key={qs(sp)} className="filters ontology-filters" role="search">
        <label className="ontology-search">{t('search.label')}<input type="search" name="q" defaultValue={q} placeholder={t('search.placeholder')} /></label>
        <div className="ontology-filter-options">
          <label>{t('filter.domain')}
            <select name="domain" defaultValue={sp.domain || ''}><option value="">{t('filter.all')}</option>{domains.map(([d, label]) => <option key={d} value={d}>{label}</option>)}</select>
          </label>
          <label>{t('filter.source')}
            <select name="source" defaultValue={sp.source || ''}><option value="">{t('filter.all')}</option><option value="curated">{t('source.curated')}</option><option value="obo">{t('source.obo')}</option><option value="lov">{t('source.lov')}</option><option value="bioregistry">{t('source.bioregistry')}</option><option value="tib">{t('source.tib')}</option><option value="aberowl">{t('source.aberowl')}</option></select>
          </label>
          <label>{t('filter.definition')}
            <select name="def" defaultValue={sp.def || ''}><option value="">{t('filter.all')}</option><option value="parsed">{t('filter.parsedOnly')}</option></select>
          </label>
          <label>{t('filter.status')}
            <select name="status" defaultValue={sp.status || ''}><option value="">{t('filter.all')}</option><option value="active">{t('filter.activeOnly')}</option><option value="recent">{t('filter.recentOnly')}</option></select>
          </label>
        </div>
        <div className="filter-actions">
          <a className="btn ghost" href={`/${locale}/ontologies`}>{t('filter.clear')}</a>
          <button className="btn" type="submit">{t('search.submit')}</button>
        </div>
      </form>
      {kit && (
        <section className="kit-panel">
          <h2>{t('kits.panelTitle')}</h2>
          <KitChips items={kit.items.slice(0, 6)} locale={locale} t={t} />
          <p className="small muted" style={{ margin: '8px 0 0' }}>{t('kits.panelNote')} <Link href={`/${locale}/kits`}>{t('kits.all')}</Link></p>
        </section>
      )}
      <h2 className="ontology-result-count" aria-live="polite">{t('search.count', { count: list.length })}</h2>
      {list.length === 0 && similar.length > 0 ? (
        <p className="notice warn" style={{ marginTop: 12 }}>{t('search.noNameMatch')}</p>
      ) : list.length === 0 ? (
        <div className="empty"><strong>{t('search.noResults')}</strong><p style={{ margin: '6px 0 0' }}>{t('search.noResultsHelp')}</p></div>
      ) : (
        <ul className="rows">
          {list.slice((page - 1) * PER, page * PER).map(({ r }) => (
            <li key={r.slug}>
              <div>
                <h3><Link href={`/${locale}/ontologies/${r.slug}`} lang="en">{r.name}</Link><span className="prefix">{r.prefix}</span></h3>
                <Description r={r} t={t} locale={locale} clamp />
                <ResourceTags r={r} t={t} pubCount={pubCount.get(r.slug)} up={upkeep(r, cat)} />
              </div>
              <div className="side">
                {r.stats && <span className="nums">{t('stats.short', { classes: r.stats.classes, properties: r.stats.properties })}</span>}
                {r.stats && <span className="split" aria-hidden="true"><i className="a" style={{ flex: Math.log10(r.stats.classes + 1) + 0.1 }} /><i className="b" style={{ flex: Math.log10(r.stats.properties + 1) + 0.1 }} /></span>}
                {!r.stats && r.reported && <span className="nums">{t('reported.short', { classes: r.reported.classes })}</span>}
                {relCount.get(r.slug) ? <span>{t('list.connections', { count: relCount.get(r.slug)! })}</span> : null}
                <CompareToggle slug={r.slug} add={t('compare.add')} remove={t('compare.remove')} full={t('compare.full')} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pages={pages} t={t} href={(p) => `/${locale}/ontologies${qs({ ...sp, page: p })}`} />
      {similar.length > 0 && page === 1 && (
        <section className="section" style={{ paddingTop: 44 }}>
          <h2>{t('search.similarTitle')}</h2>
          <p className="section-note">{t('search.similarNote')}</p>
          <ul className="rows">
            {similar.map(({ r, score, shared }) => (
              <li key={r.slug}>
                <div>
                  <h3><Link href={`/${locale}/ontologies/${r.slug}`} lang="en">{r.name}</Link><span className="prefix">{r.prefix}</span></h3>
                  <Description r={r} t={t} locale={locale} clamp />
                  <p className="small muted" style={{ margin: 0 }}>{t('similar.shared')} <span className="mono" lang="en">{shared.join(', ')}</span></p>
                </div>
                <div className="side"><span className="bar" style={{ width: 80 }}><i style={{ width: `${Math.min(100, (score / similar[0].score) * 100)}%` }} /></span><span className="mono">{score.toFixed(2)}</span></div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
