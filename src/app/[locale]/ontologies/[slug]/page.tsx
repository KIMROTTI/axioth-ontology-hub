import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CompareToggle } from '@/components/Compare';
import EgoGraph, { type EgoItem } from '@/components/EgoGraph';
import TermGraph, { type TLink, type TNode } from '@/components/TermGraph';
import OntologyGraph from '@/components/OntologyGraph';
import type { Outline } from '@/lib/fullterms';
import { getCatalog, getSimilar, getTerms, isFlagged, ONTO_RELATIONS, PUB_RELATIONS, repoName, termLabel, upkeep, getHistory } from '@/lib/catalog';
import { formatDate, getT, isLocale } from '@/lib/i18n';
import { abs, breadcrumb, JsonLd, pageMeta } from '@/lib/site';
import { analyzeTerms, ClassTree } from '@/lib/termviews';
import UseOntology from '@/components/UseOntology';
import { buildSnippets } from '@/lib/snippets';
import { lineage, type LineageNode } from '@/lib/lineage';
import { readiness } from '@/lib/readiness';
import { SITE_URL } from '@/lib/site';
import { Description, domainLabel, Ext, or, pageContext, graphStrings } from '@/lib/view';
import { demosUsing } from '../../../../../content/demos';
import FullTree from '@/components/FullTree';
import { dbOntology, dbOutline, hasDb } from '@/lib/termdb';
import { mainBranches, OutlineTree, outlineStatements } from '@/lib/outlineview';

type Props = { params: Promise<{ locale: string; slug: string }> };
const MAX_NODES = 110;

// 뼈대를 클래스 그래프의 노드·선으로. more 는 뼈대에 담기지 않은 바로 아래 자식 수(펼치면 불러온다).
function outlineGraph(o: Outline, terms: { classes: { iri: string; comment?: string | null }[] } | null) {
  const shown = new Map<number, number>();
  for (const n of o.nodes) if (n.p >= 0) shown.set(n.p, (shown.get(n.p) || 0) + 1);
  const comment = new Map((terms?.classes || []).map((c) => [c.iri, c.comment || null]));
  const nodes: TNode[] = o.nodes.map((n, i) => ({ id: n.iri, label: n.label, lang: 'en', comment: comment.get(n.iri) ?? null, own: true, size: n.s, more: Math.max(0, n.k - (shown.get(i) || 0)) || undefined }));
  const links: TLink[] = o.nodes.flatMap((n) => (n.p >= 0 ? [{ s: n.iri, t: o.nodes[n.p].iri, kind: 'sub' as const, label: 'subClassOf' }] : []));
  for (const l of o.links) if (l.s !== l.t) links.push({ s: o.nodes[l.s].iri, t: o.nodes[l.t].iri, kind: 'prop', label: l.labels.join(', ') + (l.n > l.labels.length ? ` +${l.n - l.labels.length}` : '') });
  return { nodes, links };
}


export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const r = (await getCatalog()).bySlug.get(slug);
  if (!r || !isLocale(locale)) return {};
  const t = await getT(locale);
  // 설명이 없는 항목도 검색 결과에 무엇인지 드러나도록 분야·규모로 문장을 만든다.
  // 수집한 전체 용어의 뼈대가 있으면 그 수와 큰 갈래 이름을 쓴다. 검색 결과에서 이 온톨로지가 무엇을 어떻게 나누는지 드러난다.
  const ol = await dbOutline(slug);
  const size = ol ? { classes: ol.classes, properties: ol.properties } : r.stats ? { classes: r.stats.classes, properties: r.stats.properties } : null;
  const facts = [t(`kind.${r.kind}`), t(`domain.${r.domain}`) || r.domain, size ? (size.properties ? t('stats.short', { classes: size.classes.toLocaleString(locale), properties: size.properties.toLocaleString(locale) }) : t('stats.classesOnly', { classes: size.classes.toLocaleString(locale) })) : null].filter(Boolean).join(' · ');
  const names = ol ? mainBranches(ol).branches.slice(0, 3).map((b) => b.label).join(', ') : '';
  const tail = facts + (names ? `. ${t('outline.meta', { names })}` : '');
  // 설명은 160자에서 잘리므로, 규모와 큰 갈래가 남도록 설명문 쪽을 먼저 줄인다.
  const text = (locale === 'ko' && r.summaryKo) || r.description;
  const room = Math.max(60, 158 - tail.length);
  const head = text ? (text.length > room ? `${text.slice(0, room - 1).replace(/\s+\S*$/, '')}…` : text) : `${r.name}:`;
  return pageMeta({ locale, path: `/ontologies/${slug}`, title: `${r.name} (${r.prefix})`, description: `${head} ${tail}`, type: 'article' });
}

export default async function OntologyDetail({ params }: Props) {
  const { locale, t, cat } = await pageContext(params);
  const { slug } = await params;
  const r = cat.bySlug.get(slug);
  if (!r) notFound();
  const [terms, simAll, outline] = await Promise.all([getTerms(slug), getSimilar(), dbOutline(slug)]);
  // 뼈대가 있으면(데이터베이스, 수집한 전체 용어) 구조 요약을 그것으로 보여 준다. 없으면 화면용 용어 파일(큰 온톨로지는 표본)로.
  const main = outline ? mainBranches(outline) : null;
  const outlineStmts = outline ? outlineStatements(outline) : [];
  // 데이터베이스가 이 온톨로지의 용어를 얼마나 담고 있는지(없으면 안내에서 그 부분을 뺀다).
  let fullIndex: Record<string, [number, number, number]> | null = null;
  if (hasDb()) {
    const o = await dbOntology(slug).catch(() => null);
    if (o) fullIndex = { [slug]: [o.classes, o.total, o.partial ? 1 : 0] };
  }
  const sim = simAll[slug] || { ontologies: [], publications: [] };
  const out = cat.relations.filter((x) => x.from === slug && ONTO_RELATIONS.includes(x.type));
  const inc = cat.relations.filter((x) => x.to === slug && ONTO_RELATIONS.includes(x.type));
  const pubs = cat.relations.filter((x) => x.to === slug && PUB_RELATIONS.includes(x.type));
  const name = (s: string) => cat.bySlug.get(s)?.name ?? s;

  // 클래스 그래프와 "한눈에 읽기" 요약: 정의 파일에 직접 적힌 내용만 사용한다.
  const c0 = r.check;
  const views = terms ? analyzeTerms(terms, locale, MAX_NODES) : null;
  const graph = views?.graph ?? null, reading = views?.reading ?? null, tree = views?.tree ?? [];
  // 표본 그래프에 다 담기지 않는 온톨로지는 뼈대에서 시작하고 펼치면 데이터베이스에서 더 불러온다.
  const skeleton = outline && outline.nodes.length && (!graph || outline.classes > MAX_NODES) ? outlineGraph(outline, terms) : null;
  const group = (list: typeof out, key: 'to' | 'from') => {
    const m = new Map<string, { types: Set<string>; count: number }>();
    for (const x of list) { const g = m.get(x[key]) || { types: new Set<string>(), count: 0 }; g.types.add(x.type); g.count = Math.max(g.count, x.count || 0); m.set(x[key], g); }
    return [...m].sort((a, b) => b[1].count - a[1].count);
  };
  const uses = group(out, 'to'), usedBy = group(inc, 'from');
  // owl:imports: 정의 파일에 적힌 IRI 그대로(허브에 없는 것 포함). 그 목록을 기록하기 전 수집본이면 허브 안의 imports 관계에서 되살린다.
  const imported = r.imports ?? out.filter((x) => x.type === 'imports').map((x) => ({ iri: x.evidence.match(/<([^>]+)>/)?.[1] ?? x.to, slug: x.to as string | null }));
  const importedBy = [...new Set(inc.filter((x) => x.type === 'imports').map((x) => x.from))].sort((a, b) => name(a).localeCompare(name(b)));
  const fetched = !!c0.sha256, parsedOk = c0.status === 'parsed';
  const steps = [
    { k: 'fetch', state: fetched ? 'done' : c0.status === 'not_checked' ? 'pending' : 'fail' },
    { k: 'parse', state: parsedOk ? 'done' : fetched ? 'fail' : 'pending' },
    { k: 'extract', state: r.stats ? 'done' : 'pending' },
  ];
  const ego: EgoItem[] = [
    ...out.map((x) => ({ id: x.to, label: cat.bySlug.get(x.to)?.prefix ?? x.to, href: `/${locale}/ontologies/${x.to}`, group: 'ontology' })),
    ...inc.map((x) => ({ id: x.from, label: cat.bySlug.get(x.from)?.prefix ?? x.from, href: `/${locale}/ontologies/${x.from}`, group: 'ontology' })),
    ...pubs.map((x) => { const p = cat.pubBySlug.get(x.from.slice(4))!; return { id: x.from, label: p.title, href: `/${locale}/publications/${p.slug}`, group: 'publication' }; }),
    ...(r.repository ? [{ id: 'repo', label: repoName(r.repository), href: null, group: 'repository' }] : []),
    ...sim.ontologies.slice(0, 5).map((s) => ({ id: s.id, label: cat.bySlug.get(s.id)?.prefix ?? s.id, href: `/${locale}/ontologies/${s.id}`, group: 'candidate' })),
  ].filter((v, i, a) => a.findIndex((w) => w.id === v.id) === i);
  const c = r.check;
  const repo = r.repository ? cat.repos?.[r.repository.replace(/\/$/, '').replace(/\.git$/, '')] : undefined;
  const up = upkeep(r, cat);
  const lin = await lineage(slug);
  const signals = readiness(r, terms);
  const history = (await getHistory())[slug] || [];
  const LinTree = ({ nodes }: { nodes: LineageNode[] }) => (
    <ul className="lineage">
      {nodes.map((n) => (
        <li key={n.slug}>
          <Link href={`/${locale}/ontologies/${n.slug}`} title={name(n.slug)}><span className="mono">{cat.bySlug.get(n.slug)?.prefix}</span> <span className="small" lang="en">{name(n.slug)}</span></Link>
          {n.seen && <span className="small muted"> {t('lineage.repeat')}</span>}
          {n.more > 0 && <span className="small muted"> +{n.more}</span>}
          {n.children.length > 0 && <LinTree nodes={n.children} />}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="wrap">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'DefinedTermSet', '@id': abs(`/${locale}/ontologies/${r.slug}`), name: r.name, alternateName: r.prefix, identifier: r.namespace,
        description: (locale === 'ko' && r.summaryKo) || r.description || undefined, url: abs(`/${locale}/ontologies/${r.slug}`), inLanguage: 'en',
        sameAs: [r.homepage, r.repository, r.ontologyIri].filter(Boolean), license: r.license?.url || r.license?.label, version: r.version?.info || undefined,
        about: domainLabel(t, r.domain), dateModified: (r.check.checkedAt || cat.generatedAt).slice(0, 10), includedInDataCatalog: { '@type': 'DataCatalog', name: 'Axioth Ontology Hub', url: abs(`/${locale}`) },
        citation: pubs.slice(0, 5).map((x) => { const p = cat.pubBySlug.get(x.from.slice(4))!; return { '@type': 'ScholarlyArticle', name: p.title, url: p.url }; }),
        hasDefinedTerm: outline ? outline.nodes.slice(0, 12).map((h) => { const x = terms?.classes.find((c) => c.iri === h.iri); return { '@type': 'DefinedTerm', name: h.label, termCode: h.iri.replace(r.namespace, `${r.prefix}:`), url: h.iri, description: x?.comment || undefined }; }) : reading ? [...new Map([...reading.hubs, ...reading.roots].map((h) => [h.iri, h])).values()].slice(0, 12).map((h) => ({ '@type': 'DefinedTerm', name: h.label, termCode: h.iri.replace(r.namespace, `${r.prefix}:`), url: h.iri, description: h.comment || undefined })) : undefined,
      }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('nav.ontologies'), `/${locale}/ontologies`], [r.name, `/${locale}/ontologies/${r.slug}`]])} />
      <div className="page-head">
        <p className="crumbs"><Link href={`/${locale}/ontologies`}>{t('nav.ontologies')}</Link> / <span className="mono">{r.prefix}</span></p>
        <h1 lang="en">{r.name}</h1>
        {locale !== 'en' && r.names?.[locale] && <p className="small muted" lang={locale} style={{ margin: '4px 0 0' }}>{r.names[locale]} <a href={`https://www.wikidata.org/wiki/${r.wikidata}`} rel="noopener noreferrer" className="muted">(Wikidata)</a></p>}
      </div>
      {isFlagged(r) && <p className="notice warn">{or(t, `status.${r.status}.note`, r.status)}{r.replacedBy && <> <Link href={`/${locale}/ontologies/${r.replacedBy}`}>{t('status.replacedBy', { name: name(r.replacedBy) })}</Link></>}</p>}
      <Description r={r} t={t} locale={locale} />

      <dl className="titleblock">
        <div className="wide"><dt>{t('field.namespace')}</dt><dd className="mono">{r.namespace}</dd></div>
        <div><dt>{t('field.kind')}</dt><dd>{t(`kind.${r.kind}`)}</dd></div>
        <div><dt>{t('field.domain')}</dt><dd><Link href={`/${locale}/ontologies?domain=${r.domain}`}>{domainLabel(t, r.domain)}</Link></dd></div>
        <div><dt>{t('field.version')}</dt><dd>{r.version?.info || r.version?.iri ? <span lang="en">{r.version.info || r.version.iri}</span> : <span className="muted">{t('common.unverified')}</span>}</dd></div>
        <div><dt>{t('field.license')}</dt><dd>{r.license ? <>{r.license.url ? <Ext href={r.license.url}>{r.license.label.replace(/^https?:\/\//, '').slice(0, 48)}</Ext> : <span lang="en">{r.license.label.slice(0, 80)}</span>} <span className="small muted">({t(`basis.${r.license.basis}`)})</span></> : <span className="muted">{t('resource.licenseUnknown')}</span>}</dd></div>
        <div><dt>{t('field.steward')}</dt><dd>{r.standard || r.contact || <span className="muted">{t('common.unregistered')}</span>}</dd></div>
        <div><dt>{t('field.check')}</dt><dd>{t(`check.${c.status}`)}{c.checkedAt && <span className="small muted"> · {formatDate(c.checkedAt, locale)}</span>}</dd></div>
        <div><dt>{t('field.source')}</dt><dd>{t(`source.${r.source}`)}</dd></div>
        <div className="wide"><dt>{t('field.upkeep')}</dt><dd>
          <span className={`tag ${up.level === 'recent' ? 'ok' : up.level === 'archived' ? 'warn' : ''}`}>{t(`upkeep.${up.level}`)}</span>
          {up.changed && <span className="small muted"> {[t('repo.pushed', { date: formatDate(up.changed, locale) }) + ` (${t(repo?.pushedAt ? 'upkeep.basisRepo' : 'upkeep.basisFile')})`, up.openIssues !== null ? t('upkeep.issues', { count: up.openIssues }) : null].filter(Boolean).join(' · ')}</span>}
        </dd></div>
        {!r.stats && r.reported && <div className="wide"><dt>{t('field.reported')}</dt><dd>{t('reported.value', { classes: r.reported.classes, properties: r.reported.properties, source: t(`source.${r.reported.source}`) })}</dd></div>}
        {r.alsoIn?.length ? <div><dt>{t('field.alsoIn')}</dt><dd>{r.alsoIn.map((x) => t(`source.${x}`)).join(', ')}</dd></div> : null}
        {r.lovStats && r.lovStats.reusedByVocabularies !== null && <div><dt>{t('field.lovReuse')}</dt><dd>{t('lov.reuse', { vocabs: r.lovStats.reusedByVocabularies, datasets: r.lovStats.reusedByDatasets ?? 0 })}</dd></div>}
      </dl>
      <div className="actions">
        {r.homepage && <a className="btn" href={r.homepage} rel="noopener noreferrer">{t('resource.official')}</a>}
        {r.distributions[0] && <a className="btn ghost" href={r.distributions[0].url} rel="noopener noreferrer">{t('resource.definitionFile')}</a>}
        {r.repository && <a className="btn ghost" href={r.repository} rel="noopener noreferrer">{t('resource.repository')}</a>}
        {terms && <Link className="btn ghost" href={`/${locale}/make/check?load=${r.slug}&tab=query`}>{t('lab.askThis')}</Link>}
        <CompareToggle slug={r.slug} add={t('compare.add')} remove={t('compare.remove')} full={t('compare.full')} />
      </div>
      {r.namespace && (
        <UseOntology
          snippets={{ ...buildSnippets(r, reading?.hubs[0]?.iri ?? null, terms?.properties ?? []), badge: `[![Listed on Axioth Ontology Hub](${SITE_URL}/badge/${r.slug}.svg)](${SITE_URL}/en/ontologies/${r.slug})` }}
          s={{ title: t('use.title'), note: t('use.note'), copy: t('lab.cCopy'), copied: t('lab.cCopied'), badge: t('use.badge') }}
        />
      )}
      <section className="ready" aria-labelledby="ready-h">
        <h2 id="ready-h">{t('ready.title')} <span className="small muted">{t('ready.count', { ok: signals.filter((x) => x.ok).length, total: signals.length })}</span></h2>
        <ul>
          {signals.map((x) => (
            <li key={x.id} className={x.ok ? 'ok' : x.ok === null ? 'na' : 'no'}>
              <span aria-hidden="true">{x.ok ? '✓' : x.ok === null ? '–' : '✕'}</span>
              {t(`ready.${x.id}`)}{x.value && <span className="mono small muted"> {x.value}</span>}
              <span className="sr-only"> {x.ok ? t('ready.yes') : x.ok === null ? t('ready.unknown') : t('ready.no')}</span>
            </li>
          ))}
        </ul>
        <p className="small muted">{t('ready.note')} <Link href={`/${locale}/blog/persistent-iris`}>{t('ready.guide')}</Link></p>
      </section>
      <nav className="subnav" aria-label={t('detail.sections')}>
        {((reading && r.stats) || outline) && <a href="#reading">{t('detail.reading')}</a>}
        {(tree.length > 0 || fullIndex?.[r.slug] || outline) && <a href="#tree">{t('tree.title')}</a>}
        {(graph || skeleton) && <a href="#graph">{t('detail.graph')}</a>}
        {(imported.length > 0 || importedBy.length > 0) && <a href="#imports">{t('detail.imports')}</a>}
        <a href="#relations">{t('detail.relations')}</a>
        <a href="#similar">{t('detail.similar')}</a>
        <a href="#publications">{t('detail.publications')}</a>
        <a href="#files">{t('detail.files')}</a>
      </nav>

      {((reading && r.stats) || outline) && (
        <section className="section" id="reading">
          <h2>{t('detail.reading')}</h2>
          <p className="section-note">{t('reading.note')}</p>
          <dl className="figures">
            <div><dt>{t('stats.classes')}</dt><dd>{(outline ? outline.classes : r.stats!.classes).toLocaleString(locale)}</dd></div>
            <div><dt>{t('stats.properties')}</dt><dd>{(outline ? outline.properties : r.stats!.properties).toLocaleString(locale)}</dd></div>
            {r.stats?.triples != null && <div><dt>{t('stats.triples')}</dt><dd>{r.stats.triples.toLocaleString(locale)}</dd></div>}
            <div><dt>{t('detail.relations')}</dt><dd>{(uses.length + usedBy.length).toLocaleString(locale)}</dd></div>
            <div><dt>{t('detail.publications')}</dt><dd>{pubs.length.toLocaleString(locale)}</dd></div>
          </dl>
          <p className="small muted" style={{ marginTop: 6 }}>{outline ? t('outline.basis') : r.stats!.basis === 'ols4' ? t('stats.basisOls') : t('stats.basis', { external: r.stats!.externalClasses + r.stats!.externalProperties })}</p>
          {outline && main && main.total > 1 && (
            <p style={{ marginTop: 16 }}>
              {t('outline.summary', { classes: outline.classes.toLocaleString(locale), branches: main.total.toLocaleString(locale), depth: outline.depth, top: main.branches[0].label, size: main.branches[0].s.toLocaleString(locale) })}
              {main.umbrella.length > 0 && ` ${t('outline.umbrella', { names: main.umbrella.map((u) => u.label).join(' › ') })}`}
            </p>
          )}
          {outline && fullIndex?.[r.slug]?.[2] === 1 && <p className="small muted">{t('outline.partial', { classes: outline.classes.toLocaleString(locale), total: (fullIndex[r.slug][1] || outline.classes).toLocaleString(locale) })}</p>}
          <div className="cols" style={{ marginTop: 20 }}>
            {outline && main ? (
              <div>
                <h3>{t('outline.branches')}</h3>
                <p className="small muted">{t('outline.branchesNote')}</p>
                <div className="chips">{main.branches.slice(0, 16).map((b) => <span className="chip" key={b.iri} lang="en">{b.label}<small>{b.s.toLocaleString(locale)}</small></span>)}{main.total > Math.min(16, main.branches.length) && <span className="chip"><small>{t('tree.more', { count: main.total - Math.min(16, main.branches.length) })}</small></span>}</div>
              </div>
            ) : reading && (
            <div>
              {reading.hubs.length > 0 && <><h3>{t('reading.hubs')}</h3><p className="small muted">{t('reading.hubsNote')}</p><div className="chips">{reading.hubs.map((h) => <span className="chip" key={h.iri} lang={termLabel(h, locale).lang}>{termLabel(h, locale).text}</span>)}</div></>}
              {reading.roots.length > 0 && <><h3 style={{ marginTop: 20 }}>{t('reading.roots')}</h3><p className="small muted">{t('reading.rootsNote')}</p><div className="chips">{reading.roots.map((h) => <span className="chip" key={h.iri} lang={termLabel(h, locale).lang}>{termLabel(h, locale).text}</span>)}</div></>}
            </div>
            )}
            {outlineStmts.length > 0 ? (
              <div>
                <h3>{t('reading.statements')}</h3>
                <p className="small muted">{t('outline.linksNote')}</p>
                <ul className="stmts">{outlineStmts.map((s, i) => <li className="stmt" key={i}><span className="n" lang="en">{s.s}</span><span className="p" lang="en">{s.p}</span><span className="n" lang="en">{s.o}</span></li>)}</ul>
              </div>
            ) : reading && reading.stmts.length > 0 && (
              <div>
                <h3>{t('reading.statements')}</h3>
                <p className="small muted">{t('reading.statementsNote')}</p>
                <ul className="stmts">{reading.stmts.map((s, i) => <li className="stmt" key={i}><span className="n">{s.s}</span><span className="p">{s.p}</span><span className="n">{s.o}</span></li>)}</ul>
              </div>
            )}
          </div>
        </section>
      )}

      {(fullIndex?.[r.slug] || tree.length > 0 || outline) && (
        <section className="section" id="tree">
          <h2>{t('tree.title')}</h2>
          {outline && outline.nodes.length > 0 && (
            <>
              {/* 뼈대: 서버에서 HTML로 나가므로 검색엔진도 구조를 읽는다. */}
              <h3>{t('outline.title')}</h3>
              <p className="section-note">{t('outline.note')}</p>
              <OutlineTree o={outline} locale={locale} more={(count) => t('tree.more', { count })} />
            </>
          )}
          {fullIndex?.[r.slug] ? (
            <>
              {/* 수집한 용어 전체를 한 층씩 불러와 보여 준다(데이터베이스). */}
              {outline && <h3 style={{ marginTop: 28 }}>{t('outline.allTitle')}</h3>}
              <p className="section-note">{t('ftree.note')}</p>
              <FullTree slug={r.slug} locale={locale} s={Object.fromEntries((['title', 'classes', 'properties', 'search', 'searchId', 'byId', 'none', 'more', 'moreFound', 'partial', 'loading', 'obsolete'] as const).map((k) => [k, t(`ftree.${k}`, { count: '{count}', known: '{known}', total: '{total}' })]))} />
            </>
          ) : (
            <>
              <p className="section-note">{t('tree.note')}</p>
              <ClassTree tree={tree} more={(count) => t('tree.more', { count })} />
            </>
          )}
        </section>
      )}

      {((graph && graph.nodes.length > 0) || skeleton) && (
        <section className="section" id="graph">
          <h2>{t('detail.graph')}</h2>
          {skeleton ? (
            <>
              <p className="section-note">{t('graph.note')} {t('graph.outlineNote', { total: outline!.classes.toLocaleString(locale) })}</p>
              <OntologyGraph slug={r.slug} nodes={skeleton.nodes} links={skeleton.links} strings={graphStrings(t)} />
            </>
          ) : graph && (
            <>
              <p className="section-note">{t('graph.note')}{graph.total > MAX_NODES && ` ${t('graph.truncated', { shown: MAX_NODES, total: graph.total })}`}</p>
              <TermGraph nodes={graph.nodes} links={graph.links} unions={graph.unions} free={graph.free} strings={graphStrings(t)} />
            </>
          )}
          {(['classes', 'properties'] as const).map((k) => {
            const list = (terms?.[k] || []).filter((x) => x.own && !x.deprecated);
            if (!list.length) return null;
            return (
              <details key={k} style={{ marginTop: 14 }}>
                <summary>{t(`terms.${k}`, { count: list.length })}</summary>
                <div className="termlist">
                  <table>
                    <thead><tr><th>{t('terms.term')}</th><th>{t('terms.definition')}</th></tr></thead>
                    <tbody>{list.slice(0, 300).map((x) => <tr key={x.iri}><td><span lang={termLabel(x, locale).lang}>{termLabel(x, locale).text}</span><br /><span className="mono small muted">{x.iri.replace(r.namespace, r.prefix + ':')}</span></td><td lang="en" className="small">{x.comment || <span className="muted" lang={locale}>{t('common.unregistered')}</span>}</td></tr>)}</tbody>
                  </table>
                </div>
                {list.length > 300 && <p className="small muted">{t('terms.more', { shown: 300, total: list.length })}</p>}
              </details>
            );
          })}
        </section>
      )}
      {!terms && !skeleton && (
        <section className="section" id="graph">
          <h2>{t('detail.graph')}</h2>
          <p className="notice warn">{c.status === 'failed' ? t('graph.failed', { error: c.error || '' }) : t('graph.notChecked')}</p>
        </section>
      )}

      {demosUsing(r.slug).length > 0 && (
        <section className="section" id="demos">
          <h2>{t('cases.builtWith')}</h2>
          <ul className="demo-cards onto-demos">
            {demosUsing(r.slug).map((d) => (
              <li key={d.path}><Link href={`/${locale}/cases/${d.path}`}><span className="demo-shot"><img src={`/cases/${d.img}.webp`} alt="" width={1280} height={800} loading="lazy" /></span><span className="demo-meta"><h3>{d.titleKey ? t(d.titleKey) : d.title![locale === 'ko' ? 'ko' : 'en']}</h3></span></Link></li>
            ))}
          </ul>
        </section>
      )}
      {(imported.length > 0 || importedBy.length > 0) && (
        <section className="section" id="imports">
          <h2>{t('detail.imports')}</h2>
          <p className="section-note">{t('imports.note')}</p>
          <div className="lineage-cells">
            <div>
              <h3>{t('imports.out')} <span className="small muted">{imported.length}</span></h3>
              {imported.length ? (
                <ul className="lineage">
                  {imported.map((x) => (
                    <li key={x.iri}>
                      {x.slug && cat.bySlug.has(x.slug)
                        ? <Link href={`/${locale}/ontologies/${x.slug}`} title={x.iri}><span className="mono">{cat.bySlug.get(x.slug)?.prefix}</span> <span className="small" lang="en">{name(x.slug)}</span></Link>
                        : <><Ext href={x.iri}><span className="mono">{x.iri}</span></Ext> <span className="small muted">{t('imports.external')}</span></>}
                    </li>
                  ))}
                </ul>
              ) : <p>{t('common.none')}</p>}
            </div>
            <div>
              <h3>{t('imports.in')} <span className="small muted">{importedBy.length}</span></h3>
              {importedBy.length ? (
                <ul className="lineage">
                  {importedBy.slice(0, 40).map((s) => (
                    <li key={s}><Link href={`/${locale}/ontologies/${s}`} title={name(s)}><span className="mono">{cat.bySlug.get(s)?.prefix}</span> <span className="small" lang="en">{name(s)}</span></Link></li>
                  ))}
                  {importedBy.length > 40 && <li className="small muted">{t('tree.more', { count: importedBy.length - 40 })}</li>}
                </ul>
              ) : <p>{t('common.none')}</p>}
            </div>
          </div>
        </section>
      )}
      <section className="section" id="relations">
        <h2>{t('detail.relations')}</h2>
        <p className="section-note">{t('relations.note')}</p>
        {(lin.upTotal > 0 || lin.downTotal > 0) && (
          <div className="lineage-cells">
            <div>
              <h3>{t('lineage.up')} <span className="small muted">{t('lineage.upCount', { count: lin.upTotal })}</span></h3>
              {lin.up.length ? <LinTree nodes={lin.up} /> : <p>{t('common.none')}</p>}
            </div>
            <div>
              <h3>{t('lineage.down')} <span className="small muted">{t('lineage.downCount', { direct: lin.downDirect.length, total: lin.downTotal })}</span></h3>
              {lin.downDirect.length ? (
                <ul className="lineage">
                  {lin.downDirect.slice(0, 12).map((d) => (
                    <li key={d.slug}><Link href={`/${locale}/ontologies/${d.slug}`} title={name(d.slug)}><span className="mono">{cat.bySlug.get(d.slug)?.prefix}</span> <span className="small" lang="en">{name(d.slug)}</span></Link>{d.total > 0 && <span className="small muted"> {t('lineage.sub', { count: d.total })}</span>}</li>
                  ))}
                  {lin.downDirect.length > 12 && <li className="small muted">{t('tree.more', { count: lin.downDirect.length - 12 })}</li>}
                </ul>
              ) : <p>{t('common.none')}</p>}
            </div>
          </div>
        )}
        {(lin.upTotal > 0 || lin.downTotal > 0) && <p className="small muted" style={{ margin: '8px 0 20px', maxWidth: '80ch' }}>{t('lineage.note')}</p>}
        {(uses.length > 0 || usedBy.length > 0) && (
          <div className="cells" style={{ marginBottom: 16 }}>
            {([[t('relations.uses'), uses], [t('relations.usedBy'), usedBy]] as const).map(([title, list]) => (
              <div key={title}>
                <h3>{title} <span className="label">{list.length}</span></h3>
                {list.length === 0 ? <p>{t('common.none')}</p> : (
                  <div className="chips" style={{ marginTop: 10 }}>
                    {list.slice(0, 40).map(([s, g]) => <Link key={s} className="chip" href={`/${locale}/ontologies/${s}`} title={name(s)}>{cat.bySlug.get(s)?.prefix}<small>{[...g.types].map((ty) => t(`rel.${ty}`)).join(' · ')}{g.count ? ` ${g.count}` : ''}</small></Link>)}
                    {list.length > 40 && <span className="chip"><small>{t('tree.more', { count: list.length - 40 })}</small></span>}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        {ego.length > 0 && <EgoGraph center={r.prefix} items={ego} title={t('detail.relations')} />}
        {ego.length > 0 && <p className="legend"><span><span className="dot" style={{ border: '1.5px solid var(--fg)' }} />{t('legend.ontology')}</span><span><span className="dot" style={{ background: '#f5a623' }} />{t('legend.publication')}</span><span><span className="dot" style={{ background: 'var(--fg-3)' }} />{t('legend.repository')}</span><span><i className="ln dash" />{t('legend.candidate')}</span></p>}
        {out.length + inc.length === 0 ? <p className="empty" style={{ marginTop: 14 }}>{t('relations.none')}</p> : (
          <details style={{ marginTop: 14 }}><summary>{t('relations.table', { count: out.length + inc.length })}</summary>
          <div className="table-scroll" style={{ marginTop: 8 }}>
            <table>
              <thead><tr><th>{t('relations.direction')}</th><th>{t('relations.resource')}</th><th>{t('relations.type')}</th><th>{t('relations.evidence')}</th></tr></thead>
              <tbody>
                {[...out.map((x) => ({ x, other: x.to, dir: 'out' })), ...inc.map((x) => ({ x, other: x.from, dir: 'in' }))].map(({ x, other, dir }, i) => (
                  <tr key={i}>
                    <td>{t(`relations.${dir}`)}</td>
                    <td><Link href={`/${locale}/ontologies/${other}`} lang="en">{name(other)}</Link></td>
                    <td>{t(`rel.${x.type}`)}{x.count ? ` (${t('rel.termCount', { count: x.count })})` : ''}</td>
                    <td className="small">{t(`basis.${x.basis}`)}{x.examples ? <><br /><span className="mono muted">{x.examples.slice(0, 3).map((e) => e.replace(/^.*[#/]/, '')).join(', ')}</span></> : x.evidence.startsWith('http') ? <> · <Ext href={x.evidence}>{t('relations.source')}</Ext></> : <><br /><span className="mono muted">{x.evidence}</span></>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </details>
        )}
      </section>

      <section className="section" id="similar">
        <h2>{t('detail.similar')}</h2>
        <p className="notice warn">{t('similar.caution')}</p>
        {sim.ontologies.length === 0 && sim.publications.length === 0 ? <p className="empty">{t('similar.none')}</p> : (
          <div className="cols">
            <div>
              <h3>{t('similar.ontologies')}</h3>
              <ul className="rows" style={{ marginTop: 8 }}>
                {sim.ontologies.map((s) => { const o = cat.bySlug.get(s.id)!; return (
                  <li key={s.id}><div><Link href={`/${locale}/ontologies/${s.id}`} lang="en">{o.name}</Link><span className="prefix">{o.prefix}</span><br /><span className="small muted">{t('similar.shared')} <span className="mono" lang="en">{s.shared.join(', ')}</span>{o.repository && <> · <Ext href={o.repository}>{t('resource.repository')}</Ext></>}</span></div><div className="side"><span className="bar" style={{ width: 80 }}><i style={{ width: `${Math.min(100, s.score * 250)}%` }} /></span><span className="mono">{s.score.toFixed(2)}</span><Link className="small" href={`/${locale}/compare?ids=${slug},${s.id}`}>{t('resource.compare')}</Link></div></li>
                ); })}
              </ul>
            </div>
            {sim.publications.length > 0 && (
              <div>
                <h3>{t('similar.publications')}</h3>
                <ul className="rows" style={{ marginTop: 8 }}>
                  {sim.publications.map((s) => { const p = cat.pubBySlug.get(s.id.slice(4))!; return (
                    <li key={s.id}><div><Link href={`/${locale}/publications/${p.slug}`} lang="en">{p.title}</Link><br /><span className="small muted">{t('similar.shared')} <span className="mono" lang="en">{s.shared.join(', ')}</span></span></div><div className="side"><span className="mono">{s.score.toFixed(2)}</span></div></li>
                  ); })}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="section" id="publications">
        <h2>{t('detail.publications')}</h2>
        {pubs.length === 0 ? <p className="empty">{t('publications.noneLinked')}</p> : (
          <ul className="rows" style={{ marginTop: 12 }}>
            {pubs.slice(0, 15).map((x) => { const p = cat.pubBySlug.get(x.from.slice(4))!; return (
              <li key={x.from}>
                <div><h3 lang="en"><Link href={`/${locale}/publications/${p.slug}`}>{p.title}</Link></h3><p className="small muted" style={{ margin: 0 }}>{[p.authors.slice(0, 3).join(', ') + (p.authors.length > 3 ? ' et al.' : ''), p.venue, p.year].filter(Boolean).join(' · ')}</p></div>
                <div className="side"><span className="tag">{t(`rel.${x.type}`)}</span><span>{t(`basis.${x.basis}`)}</span></div>
              </li>
            ); })}
          </ul>
        )}
        {pubs.length > 15 && <p className="small muted" style={{ marginTop: 10 }}>{t('publications.more', { shown: 15, total: pubs.length })} <Link href={`/${locale}/publications?q=${encodeURIComponent(r.slug)}`}>{t('publications.seeAll')}</Link></p>}
      </section>

      <section className="section" id="files">
        <h2>{t('detail.files')}</h2>
        <div className="table-scroll" style={{ marginTop: 12 }}>
          <table>
            <thead><tr><th>{t('files.title')}</th><th>{t('files.format')}</th><th>{t('files.location')}</th></tr></thead>
            <tbody>
              {r.distributions.map((d) => <tr key={d.url}><td>{d.title}</td><td>{d.format === 'unknown' ? t('common.unverified') : d.format}</td><td><a className="mono" href={d.url} rel="noopener noreferrer">{d.url}</a></td></tr>)}
              {r.repository && <tr><td>{t('resource.repository')}</td><td>—</td><td><a className="mono" href={r.repository} rel="noopener noreferrer">{r.repository}</a>{repo && <><br /><span className="small muted">{[repo.license ? t('repo.license', { license: repo.license }) : null, repo.pushedAt ? t('repo.pushed', { date: formatDate(repo.pushedAt, locale) }) : null, repo.archived ? t('repo.archived') : null].filter(Boolean).join(' · ')}</span></>}</td></tr>}
            </tbody>
          </table>
        </div>
        <h3 style={{ marginTop: 24 }}>{t('history.title')}</h3>
        {history.length ? (
          <ul className="history">
            {history.map((h) => (
              <li key={h.to}>
                <strong>{formatDate(h.from, locale)} → {formatDate(h.to, locale)}</strong>{' '}
                <span className="small muted">{[h.versionBefore !== h.versionAfter && h.versionAfter ? `${h.versionBefore ?? '?'} → ${h.versionAfter}` : null, t('history.counts', { added: h.added, removed: h.removed })].filter(Boolean).join(' · ')}</span>
                {(h.addedSample.length > 0 || h.removedSample.length > 0) && (
                  <details><summary className="small">{t('history.show')}</summary>
                    {h.addedSample.length > 0 && <p className="mono small" lang="en">+ {h.addedSample.map((i) => i.replace(/^.*[#/]/, '')).join(', ')}{h.added > h.addedSample.length ? ', …' : ''}</p>}
                    {h.removedSample.length > 0 && <p className="mono small" lang="en">− {h.removedSample.map((i) => i.replace(/^.*[#/]/, '')).join(', ')}{h.removed > h.removedSample.length ? ', …' : ''}</p>}
                  </details>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="small muted">{t('history.none')}</p>}
        <h3 style={{ marginTop: 24 }}>{t('files.checkRecord')}</h3>
        <ol className="pipe">{steps.map((s) => <li key={s.k} className={s.state}>{t(`pipe.${s.k}`)}<span>{t(`pipe.${s.state}`)}</span></li>)}</ol>
        <p className="small muted" style={{ marginTop: 10 }}>{t('files.checkNote')}</p>
        <dl className="titleblock" style={{ marginTop: 8 }}>
          <div><dt>{t('field.check')}</dt><dd>{t(`check.${c.status}`)}</dd></div>
          <div><dt>{t('files.checkedAt')}</dt><dd>{c.checkedAt ? formatDate(c.checkedAt, locale) : <span className="muted">{t('check.not_checked')}</span>}</dd></div>
          <div><dt>{t('files.format')}</dt><dd>{c.format || <span className="muted">—</span>}</dd></div>
          <div><dt>{t('files.parser')}</dt><dd className="mono">{c.parser || '—'}</dd></div>
          <div><dt>{t('files.size')}</dt><dd>{c.size ? `${c.size.toLocaleString(locale)} B` : '—'}</dd></div>
          {c.sha256 && <div className="wide"><dt>SHA-256</dt><dd className="mono small">{c.sha256}</dd></div>}
          {c.error && <div className="wide"><dt>{t('files.error')}</dt><dd className="mono small" lang="en">{c.error}</dd></div>}
          {c.note && <div className="wide"><dt>{t('files.note')}</dt><dd>{t(`note.${c.note}`) || c.note}</dd></div>}
        </dl>
        {r.usages.length > 0 && (
          <>
            <h3 style={{ marginTop: 24 }}>{t('files.usages')}</h3>
            <ul className="rows" style={{ marginTop: 8 }}>{r.usages.map((u, i) => <li key={i}><div><a className="mono" href={u.user} rel="noopener noreferrer">{u.user}</a>{u.description && <p className="desc small" lang="en">{u.description}</p>}</div></li>)}</ul>
          </>
        )}
        {r.registryUrl && <p className="small" style={{ marginTop: 14 }}><Ext href={r.registryUrl}>{r.source === 'lov' ? t('files.registryPageLov') : r.source === 'bioregistry' ? t('files.registryPageBioregistry') : r.source === 'obo' ? t('files.registryPage') : t('files.registryAt', { source: t(`source.${r.source}`) })}</Ext></p>}
        {r.bioregistryUrl && <p className="small"><Ext href={r.bioregistryUrl}>{t('files.registryPageBioregistry')}</Ext></p>}
        {r.source !== 'lov' && r.lovUrl && <p className="small"><Ext href={r.lovUrl}>{t('files.registryPageLov')}</Ext></p>}
      </section>
    </div>
  );
}
