import type { Metadata } from 'next';
import Link from 'next/link';
import { getSimilarityIndex, ONTO_RELATIONS, PUB_RELATIONS, type Resource } from '@/lib/catalog';
import { getT, isLocale } from '@/lib/i18n';
import { pageMeta } from '@/lib/site';
import { domainLabel, pageContext } from '@/lib/view';
import { score } from '../../../../scripts/ingest/similarity.mjs';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ ids?: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/compare', title: t('resource.compare'), description: t('compare.lede'), noindex: true });
}

export default async function Compare({ params, searchParams }: Props) {
  const { locale, t, cat } = await pageContext(params);
  const ids = [...new Set(((await searchParams).ids || '').split(',').map((s) => s.trim()).filter(Boolean))];
  const rs = ids.map((i) => cat.bySlug.get(i)).filter(Boolean).slice(0, 4) as Resource[];
  if (rs.length < 2) {
    return <div className="wrap"><div className="page-head"><h1>{t('resource.compare')}</h1></div><div className="empty"><strong>{t('compare.empty')}</strong><p><Link className="btn ghost" href={`/${locale}/ontologies`}>{t('way.find.link')} <span aria-hidden="true">→</span></Link></p></div></div>;
  }
  const index = await getSimilarityIndex();
  const vec = new Map(index.docs.map((d) => [d.id, d.vec]));
  const rels = (s: string) => cat.relations.filter((x) => (x.from === s || x.to === s) && ONTO_RELATIONS.includes(x.type));
  const neighborsOf = (s: string) => new Set(rels(s).map((x) => (x.from === s ? x.to : x.from)));
  const pairs: { a: Resource; b: Resource; direct: string[]; common: string[]; sim: { score: number; shared: string[] } }[] = [];
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
    const a = rs[i], b = rs[j];
    const direct = cat.relations.filter((x) => ONTO_RELATIONS.includes(x.type) && ((x.from === a.slug && x.to === b.slug) || (x.from === b.slug && x.to === a.slug))).map((x) => `${cat.bySlug.get(x.from)!.prefix} → ${cat.bySlug.get(x.to)!.prefix}: ${t(`rel.${x.type}`)}`);
    const nb = neighborsOf(b.slug);
    const common = [...neighborsOf(a.slug)].filter((n) => nb.has(n));
    pairs.push({ a, b, direct, common, sim: score(vec.get(a.slug) || {}, vec.get(b.slug) || {}) as { score: number; shared: string[] } });
  }
  const un = <span className="muted">{t('common.unverified')}</span>;
  const rows: [string, (r: Resource) => React.ReactNode][] = [
    [t('field.kind'), (r) => t(`kind.${r.kind}`)],
    [t('field.domain'), (r) => domainLabel(t, r.domain)],
    [t('compare.purpose'), (r) => (locale === 'ko' && r.summaryKo) || <span lang="en">{r.description?.slice(0, 220) || t('resource.noDescription')}</span>],
    [t('field.namespace'), (r) => <span className="mono small">{r.namespace}</span>],
    [t('files.format'), (r) => r.check.format || [...new Set(r.distributions.map((d) => d.format))].filter((f) => f !== 'unknown').join(', ') || un],
    [t('field.version'), (r) => r.version?.info || r.version?.iri || un],
    [t('field.license'), (r) => (r.license ? <span lang="en">{r.license.label.replace(/^https?:\/\//, '').slice(0, 60)}</span> : <span className="muted">{t('resource.licenseUnknown')}</span>)],
    [t('compare.size'), (r) => (r.stats ? t('stats.short', { classes: r.stats.classes, properties: r.stats.properties }) : <span className="muted">{t('check.not_checked')}</span>)],
    [t('compare.dependsOn'), (r) => cat.relations.filter((x) => x.from === r.slug && ONTO_RELATIONS.includes(x.type)).map((x) => cat.bySlug.get(x.to)!.prefix).join(', ') || '—'],
    [t('detail.publications'), (r) => { const n = cat.relations.filter((x) => x.to === r.slug && PUB_RELATIONS.includes(x.type)).length; return n ? t('has.publications', { count: n }) : <span className="muted">{t('common.unregistered')}</span>; }],
    [t('resource.repository'), (r) => (r.repository ? <a className="mono small" href={r.repository} rel="noopener noreferrer">{r.repository.replace(/^https?:\/\//, '')}</a> : <span className="muted">{t('common.unregistered')}</span>)],
    [t('field.check'), (r) => t(`check.${r.check.status}`)],
  ];
  return (
    <div className="wrap">
      <div className="page-head"><h1>{t('resource.compare')}</h1><p>{t('compare.lede')}</p></div>
      <p className="compare-hint small muted">{t('compare.scroll')}</p>
      <div className="table-scroll compare-grid" tabIndex={0} role="region" aria-label={t('resource.compare')}>
        <table>
          <thead><tr><th />{rs.map((r) => <th key={r.slug} style={{ whiteSpace: 'normal', minWidth: 200 }}><Link href={`/${locale}/ontologies/${r.slug}`} lang="en">{r.name}</Link><span className="prefix">{r.prefix}</span></th>)}</tr></thead>
          <tbody>{rows.map(([label, fn]) => <tr key={label}><th scope="row">{label}</th>{rs.map((r) => <td key={r.slug}>{fn(r)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <section className="section">
        <h2>{t('compare.contact')}</h2>
        <p className="section-note">{t('compare.contactNote')}</p>
        <ul className="rows">
          {pairs.map((p) => (
            <li key={p.a.slug + p.b.slug}>
              <div>
                <h3><span className="mono">{p.a.prefix}</span> ↔ <span className="mono">{p.b.prefix}</span></h3>
                <p style={{ margin: '4px 0' }}>{p.direct.length ? <>{t('compare.direct')} {p.direct.join('; ')}</> : <span className="muted">{t('compare.noDirect')}</span>}</p>
                {p.common.length > 0 && <p style={{ margin: '4px 0' }}>{t('compare.common')} {p.common.map((c) => <Link key={c} className="tag" style={{ marginRight: 6 }} href={`/${locale}/ontologies/${c}`}>{cat.bySlug.get(c)!.prefix}</Link>)}</p>}
                <p className="small muted" style={{ margin: 0 }}>{t('similar.shared')} <span className="mono" lang="en">{p.sim.shared.join(', ') || '—'}</span></p>
              </div>
              <div className="side"><span>{t('rel.similar')}</span><span className="mono">{p.sim.score.toFixed(2)}</span></div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
