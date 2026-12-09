import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import EgoGraph, { type EgoItem } from '@/components/EgoGraph';
import { getCatalog, getSimilar, PUB_RELATIONS } from '@/lib/catalog';
import { isLocale } from '@/lib/i18n';
import { abs, breadcrumb, JsonLd, pageMeta } from '@/lib/site';
import { domainLabel, pageContext } from '@/lib/view';

type Props = { params: Promise<{ locale: string; slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const cat = await getCatalog();
  const p = cat.pubBySlug.get(slug);
  if (!p || !isLocale(locale)) return {};
  const linked = cat.relations.filter((r) => r.from === `pub:${slug}`).map((r) => cat.bySlug.get(r.to)?.name).filter(Boolean);
  const description = [[p.authors.slice(0, 3).join(', '), p.venue, p.year].filter(Boolean).join(' · '), linked.length ? linked.slice(0, 4).join(', ') : null].filter(Boolean).join(' — ');
  return pageMeta({ locale, path: `/publications/${slug}`, title: p.title, description: description || p.title, type: 'article' });
}

export default async function PublicationDetail({ params }: Props) {
  const { locale, t, cat } = await pageContext(params);
  const { slug } = await params;
  const p = cat.pubBySlug.get(slug);
  if (!p) notFound();
  const sim = (await getSimilar())[`pub:${slug}`] || { ontologies: [], publications: [] };
  const rels = cat.relations.filter((r) => r.from === `pub:${slug}` && PUB_RELATIONS.includes(r.type));
  const ego: EgoItem[] = [
    ...rels.map((r) => ({ id: r.to, label: cat.bySlug.get(r.to)?.name ?? r.to, href: `/${locale}/ontologies/${r.to}`, group: 'ontology' })),
    ...sim.ontologies.slice(0, 6).map((s) => ({ id: s.id, label: cat.bySlug.get(s.id)?.name ?? s.id, href: `/${locale}/ontologies/${s.id}`, group: 'candidate' })),
  ];
  return (
    <div className="wrap">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': p.kind === 'standard' ? 'TechArticle' : 'ScholarlyArticle', name: p.title, headline: p.title, url: abs(`/${locale}/publications/${p.slug}`), sameAs: p.url,
        identifier: p.doi ? { '@type': 'PropertyValue', propertyID: 'DOI', value: p.doi } : undefined, datePublished: p.year ? String(p.year) : undefined,
        author: p.authors.length ? p.authors.map((name) => ({ '@type': 'Person', name })) : undefined, isPartOf: p.venue ? { '@type': 'Periodical', name: p.venue } : undefined,
        about: rels.map((r) => ({ '@type': 'DefinedTermSet', name: cat.bySlug.get(r.to)?.name, url: abs(`/${locale}/ontologies/${r.to}`) })),
      }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('nav.publications'), `/${locale}/publications`], [p.title, `/${locale}/publications/${p.slug}`]])} />
      <div className="page-head">
        <p className="crumbs"><Link href={`/${locale}/publications`}>{t('nav.publications')}</Link></p>
        <h1 lang="en" style={{ fontSize: 'clamp(1.4rem, 2.6vw, 2rem)' }}>{p.title}</h1>
        <p className="small">{t('publications.titleOriginal')}</p>
      </div>
      <dl className="titleblock">
        <div><dt>{t('field.kind')}</dt><dd>{t(`kind.${p.kind}`)}</dd></div>
        <div><dt>{t('publications.year')}</dt><dd>{p.year ?? <span className="muted">{t('common.unverified')}</span>}</dd></div>
        <div><dt>{t('publications.venue')}</dt><dd lang="en">{p.venue ?? <span className="muted" lang={locale}>{t('common.unverified')}</span>}</dd></div>
        <div><dt>{t('publications.verifiedBy')}</dt><dd>{t(`basis.${p.verifiedBy}`)}</dd></div>
        {p.biblio && p.biblio !== p.verifiedBy && <div><dt>{t('publications.biblioBy')}</dt><dd>{t(`basis.${p.biblio}`)}</dd></div>}
        {p.authors.length > 0 && <div className="wide"><dt>{t('publications.authors')}</dt><dd lang="en">{p.authors.join(', ')}</dd></div>}
        {p.doi && <div className="wide"><dt>DOI</dt><dd className="mono">{p.doi}</dd></div>}
      </dl>
      <div className="actions"><a className="btn" href={p.url} rel="noopener noreferrer">{t('resource.original')}</a></div>

      <section className="section">
        <h2>{t('publications.meaning')}</h2>
        <p className="section-note">{t('publications.meaningNote')}</p>
        {ego.length > 0 ? <EgoGraph center={p.year ? String(p.year) : t(`kind.${p.kind}`)} items={ego} title={t('publications.meaning')} /> : <p className="empty">{t('relations.none')}</p>}
        <p className="legend"><span><i className="ln" />{t('legend.linked')}</span><span><i className="ln dash" />{t('legend.candidate')}</span></p>
      </section>

      <section className="section">
        <h2>{t('publications.linked')}</h2>
        {rels.length === 0 ? <p className="empty">{p.about === 'catalog-design' ? t('publications.catalogDesignNote') : t('relations.none')}</p> : (
          <ul className="rows" style={{ marginTop: 12 }}>
            {rels.map((r) => { const o = cat.bySlug.get(r.to)!; return (
              <li key={r.to}>
                <div><h3 lang="en"><Link href={`/${locale}/ontologies/${o.slug}`}>{o.name}</Link><span className="prefix">{o.prefix}</span></h3><p className="desc" lang="en">{o.description}</p><div className="tags"><span className="tag">{domainLabel(t, o.domain)}</span>{o.repository && <a className="tag" href={o.repository} rel="noopener noreferrer">{t('resource.repository')}</a>}</div></div>
                <div className="side"><span className="tag">{t(`rel.${r.type}`)}</span><span>{t(`basis.${r.basis}`)}</span></div>
              </li>
            ); })}
          </ul>
        )}
      </section>

      <section className="section">
        <h2>{t('detail.similar')}</h2>
        <p className="notice warn">{t('similar.caution')}</p>
        {sim.ontologies.length + sim.publications.length === 0 ? <p className="empty">{t('similar.none')}</p> : (
          <ul className="rows">
            {sim.ontologies.map((s) => { const o = cat.bySlug.get(s.id)!; return <li key={s.id}><div><Link href={`/${locale}/ontologies/${s.id}`} lang="en">{o.name}</Link><span className="prefix">{o.prefix}</span><br /><span className="small muted">{t('similar.shared')} <span className="mono" lang="en">{s.shared.join(', ')}</span></span></div><div className="side"><span className="mono">{s.score.toFixed(2)}</span></div></li>; })}
            {sim.publications.map((s) => { const o = cat.pubBySlug.get(s.id.slice(4))!; return <li key={s.id}><div><Link href={`/${locale}/publications/${o.slug}`} lang="en">{o.title}</Link> <span className="tag">{t(`kind.${o.kind}`)}</span><br /><span className="small muted">{t('similar.shared')} <span className="mono" lang="en">{s.shared.join(', ')}</span></span></div><div className="side"><span className="mono">{s.score.toFixed(2)}</span></div></li>; })}
          </ul>
        )}
      </section>
    </div>
  );
}
