import type { Metadata } from 'next';
import Link from 'next/link';
import { after } from 'next/server';
import { keyOf } from '../../../../scripts/ingest/names.mjs';
import { getTermIndex, getTerms, ONTO_RELATIONS, termLabel, upkeep, type Term } from '@/lib/catalog';
import { alongOf, isDatatype, type Ends } from '@/lib/along';
import { FOUNDATION_NAME, foundationsOf, withoutUpper } from '@/lib/foundation';
import { getT, isLocale } from '@/lib/i18n';
import { METADATA } from '@/lib/kits';
import { recordMiss } from '@/lib/signal';
import { abs, breadcrumb, JsonLd, pageMeta } from '@/lib/site';
import { CatalogueTabs, pageContext, ResourceTags } from '@/lib/view';

// 용어로 찾기: 개념 이름 하나를 넣으면, 그 이름의 클래스·속성을 정의한 온톨로지를 정의와 함께 나란히 보여 준다.
type SP = { q?: string };
type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SP> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  const sp = await searchParams;
  return pageMeta({ locale, path: '/terms', title: t('terms.title'), description: t('terms.lede'), noindex: !!sp.q });
}

const MAX = 60;
const EXAMPLES = ['Patient', 'Person', 'Observation', 'hasPart', 'Event', 'Organization', 'Dataset', 'Sensor'];

export default async function Terms({ params, searchParams }: Props) {
  const { locale, t, cat } = await pageContext(params);
  const sp = await searchParams;
  const q = (sp.q || '').trim().slice(0, 80);
  const key = q ? keyOf(q) : '';
  const index = await getTermIndex();
  const reusedBy = new Map<string, number>();
  for (const r of cat.relations) if (ONTO_RELATIONS.includes(r.type)) reusedBy.set(r.to, (reusedBy.get(r.to) || 0) + 1);

  // 이름이 일치하는 온톨로지의 용어 파일만 읽어, 그 이름의 용어를 꺼낸다.
  const slugs = key ? (index.keys[key] || []).map((i) => index.slugs[i]) : [];
  const hits = (await Promise.all(slugs.map(async (slug) => {
    const r = cat.bySlug.get(slug);
    const terms = r ? await getTerms(slug) : null;
    if (!r || !terms) return [];
    const labelOf = new Map([...terms.classes, ...terms.properties].map((x) => [x.iri, x]));
    const match = (x: Term) => x.own && !x.deprecated && (keyOf(x.label || '') === key || keyOf(x.iri.replace(/^.*[#/]/, '')) === key);
    const name = (iri: string) => labelOf.get(iri)?.label || iri.replace(/^.*[#/]/, '');
    const foundations = await foundationsOf(slug);
    const noUpper = await withoutUpper(slug);
    return [...terms.classes.filter(match).map((x) => ({ x, kind: 'class' as const })), ...terms.properties.filter(match).map((x) => ({ x, kind: 'property' as const }))]
      .map(({ x, kind }) => ({ r, x, kind, foundations, noUpper, parents: x.parents.slice(0, 3).map(name) }));
  }))).flat();
  // 많이 가져다 쓰이는 온톨로지, 정의가 있는 용어를 먼저 둔다.
  hits.sort((a, b) => (reusedBy.get(b.r.slug) || 0) - (reusedBy.get(a.r.slug) || 0) || Number(!!b.x.comment) - Number(!!a.x.comment) || a.r.name.localeCompare(b.r.name));
  // 보여 줄 것만 상위 사슬과 정의역·치역을 따라간다.
  const shown = await Promise.all(hits.slice(0, MAX).map(async (h) => ({ ...h, along: await alongOf(h.x, h.r.slug) })));
  const ontologies = new Set(hits.map((h) => h.r.slug)).size;
  // 결과가 없는 검색은 무엇이 빠졌는지 알 수 있게 정규화한 이름만 센다(src/lib/signal.ts).
  if (key && !hits.length) after(() => recordMiss(key));

  // 이 이름으로 시작하는 다른 이름들 (정렬된 이름 목록에서 이분 탐색).
  const related: [string, number][] = [];
  if (key) {
    let lo = 0, hi = index.sorted.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (index.sorted[m] < key) lo = m + 1; else hi = m; }
    for (let i = lo; i < index.sorted.length && related.length < 40 && index.sorted[i].startsWith(key); i++) if (index.sorted[i] !== key) related.push([index.sorted[i], index.keys[index.sorted[i]].length]);
    related.sort((a, b) => b[1] - a[1]).splice(12);
  }
  const curie = (r: { prefix: string; namespace: string }, iri: string) => (iri.startsWith(r.namespace) ? `${r.prefix}:${iri.slice(r.namespace.length)}` : iri);

  return (
    <div className="wrap">
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('terms.title'), `/${locale}/terms`]])} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebPage', name: t('terms.title'), description: t('terms.lede'), url: abs(`/${locale}/terms`), potentialAction: { '@type': 'SearchAction', target: abs(`/${locale}/terms?q={q}`), 'query-input': 'required name=q' } }} />
      <div style={{ paddingTop: 28 }}><CatalogueTabs locale={locale} t={t} current="terms" /></div>
      <div className="page-head" style={{ paddingTop: 28 }}>
        <h1>{t('terms.title')}</h1>
        <p>{t('terms.lede')}</p>
      </div>
      <form className="filters" role="search">
        <label style={{ flex: '1 1 320px' }}>{t('search.label')}<input type="search" name="q" defaultValue={q} placeholder={t('terms.placeholder')} autoFocus={!q} /></label>
        <button className="btn" type="submit">{t('search.submit')}</button>
      </form>
      {!q && (
        <div className="cq-starters">
          <span>{t('terms.try')}</span>
          {EXAMPLES.map((x) => <Link key={x} href={`/${locale}/terms?q=${encodeURIComponent(x)}`} lang="en">{x}</Link>)}
        </div>
      )}
      {q && (
        <>
          <p className="small muted" aria-live="polite">{hits.length ? t('terms.count', { count: ontologies, q }) : t('terms.none', { q })}</p>
          {related.length > 0 && (
            <div className="cq-starters">
              <span>{t('terms.related')}</span>
              {related.map(([k, n]) => <Link key={k} href={`/${locale}/terms?q=${encodeURIComponent(k)}`} lang="en">{k} <span className="mono">{n}</span></Link>)}
            </div>
          )}
          {shown.length > 0 && (
            <ul className="rows term-hits">
              {shown.map(({ r, x, kind, parents, foundations, noUpper, along }) => (
                <li key={r.slug + x.iri}>
                  <div>
                    <h3>
                      <span lang="en">{termLabel(x, locale).text}</span> <span className="tag">{t(kind === 'class' ? 'terms.kindClass' : 'terms.kindProperty')}</span>
                    </h3>
                    <p className="mono small" style={{ margin: '2px 0 6px', wordBreak: 'break-all' }}><a href={x.iri} rel="noopener noreferrer">{curie(r, x.iri)}</a></p>
                    {x.comment ? <p className="desc" lang="en">{x.comment}</p> : <p className="small muted">{t('terms.noDefinition')}</p>}
                    {along.chain.length > 0 ? (
                      <p className="small muted term-chain" style={{ margin: '4px 0 0' }}>
                        {t(kind === 'class' ? 'terms.chain' : 'terms.chainProp')}{' '}
                        <span lang="en">{along.chain.map((h) => h.label).join(' → ')}</span>
                        {along.top && <> <span className="tag">{FOUNDATION_NAME[along.top]}</span></>}
                        {along.truncated && <> {t('terms.chainCut')}</>}
                        {parents.length > 1 && <> {t('terms.chainMore', { n: x.parents.length })}</>}
                      </p>
                    ) : kind === 'class' && <p className="small muted" style={{ margin: '4px 0 0' }}>{t('terms.chainNone')}</p>}
                    {kind === 'property' && <Consequence along={along} t={t} />}
                    <p className="small" style={{ margin: '8px 0 0' }}>
                      <Link href={`/${locale}/ontologies/${r.slug}`} lang="en">{r.name}</Link><span className="prefix">{r.prefix}</span>
                    </p>
                    {foundations.includes(r.slug) ? <p className="small" style={{ margin: '4px 0 0' }}>{t('terms.isFoundation')}</p> : foundations.length > 0 && (
                      <p className="small" style={{ margin: '4px 0 0' }}>
                        {t('terms.foundation')} {foundations.map((f, i) => <span key={f}>{i > 0 && ', '}<Link href={`/${locale}/ontologies/${f}`} lang="en">{FOUNDATION_NAME[f] || f}</Link></span>)}
                      </p>
                    )}
                    {noUpper ? <p className="small muted" style={{ margin: '4px 0 0' }}>{t('terms.noUpper')}</p> : METADATA.includes(r.slug) && <p className="small muted" style={{ margin: '4px 0 0' }}>{t('terms.metadataVocab')}</p>}
                    <ResourceTags r={r} t={t} up={upkeep(r, cat)} />
                  </div>
                  <div className="side">
                    {reusedBy.get(r.slug) ? <span>{t('terms.reusedBy', { count: reusedBy.get(r.slug)! })}</span> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {hits.length > MAX && <p className="small muted">{t('terms.more', { count: MAX, total: hits.length })}</p>}
          <p className="small muted" style={{ marginTop: 16, maxWidth: '80ch' }}>{t('terms.note')}</p>
        </>
      )}
    </div>
  );
}

// 속성을 쓰면 무엇이 추론되는가. rdfs:domain·range는 주어·값을 그 클래스로 만든다. domainIncludes 같은 권장 사용처는 추론되지 않는다.
type T = Awaited<ReturnType<typeof getT>>;
function Consequence({ along, t }: { along: { domain?: Ends; range?: Ends }; t: T }) {
  const names = (e: Ends) => e.hops.map((h) => h.label).join(', ');
  const { domain, range } = along;
  if (!domain && !range) return <p className="small muted" style={{ margin: '4px 0 0' }}>{t('terms.noDomainRange')}</p>;
  const datatype = range && range.hops.every((h) => isDatatype(h.iri));
  const line = (key: string, e: Ends) => <p className="small muted" style={{ margin: '4px 0 0' }}>{t(key)} <span lang="en">{names(e)}</span></p>;
  return (
    <>
      {domain && line(domain.loose ? 'terms.domainLoose' : 'terms.domainInfer', domain)}
      {range && line(datatype ? 'terms.rangeType' : range.loose ? 'terms.rangeLoose' : 'terms.rangeInfer', range)}
    </>
  );
}
