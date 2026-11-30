import type { Metadata } from 'next';
import Link from 'next/link';
import { CompareToggle } from '@/components/Compare';
import { isFlagged, matches, ONTO_RELATIONS, PUB_RELATIONS } from '@/lib/catalog';
import { getT, isLocale } from '@/lib/i18n';
import { CatalogueTabs, Description, domainLabel, Pager, pageContext, qs, ResourceTags } from '@/lib/view';

type SP = { q?: string; domain?: string; source?: string; def?: string; status?: string; sort?: string; page?: string };
type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SP> };
const PER = 20;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: (await getT(locale))('nav.ontologies') } : {};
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
  const collator = new Intl.Collator(locale);
  list.sort((a, b) => (sp.sort === 'name' || !q ? 0 : b.score - a.score) || Number(b.r.source === 'curated') - Number(a.r.source === 'curated') || collator.compare(a.r.name, b.r.name));
  const pages = Math.max(1, Math.ceil(list.length / PER));
  const page = Math.min(pages, Math.max(1, Number(sp.page) || 1));
  const domains = [...new Set(cat.resources.map((r) => r.domain))].map((d) => [d, domainLabel(t, d)] as const).sort((a, b) => collator.compare(a[1], b[1]));
  return (
    <div className="wrap">
      <div style={{ paddingTop: 28 }}><CatalogueTabs locale={locale} t={t} current="ontologies" /></div>
      <div className="page-head" style={{ paddingTop: 28 }}>
        <h1>{t('nav.ontologies')}</h1>
        <p>{t('ontologies.lede')}</p>
      </div>
      <form className="filters" role="search">
        <label style={{ flex: '1 1 260px' }}>{t('search.label')}<input type="search" name="q" defaultValue={q} placeholder={t('search.placeholder')} /></label>
        <label>{t('filter.domain')}
          <select name="domain" defaultValue={sp.domain || ''}><option value="">{t('filter.all')}</option>{domains.map(([d, label]) => <option key={d} value={d}>{label}</option>)}</select>
        </label>
        <label>{t('filter.source')}
          <select name="source" defaultValue={sp.source || ''}><option value="">{t('filter.all')}</option><option value="curated">{t('source.curated')}</option><option value="obo">{t('source.obo')}</option><option value="lov">{t('source.lov')}</option><option value="bioregistry">{t('source.bioregistry')}</option></select>
        </label>
        <label>{t('filter.definition')}
          <select name="def" defaultValue={sp.def || ''}><option value="">{t('filter.all')}</option><option value="parsed">{t('filter.parsedOnly')}</option></select>
        </label>
        <label>{t('filter.status')}
          <select name="status" defaultValue={sp.status || ''}><option value="">{t('filter.all')}</option><option value="active">{t('filter.activeOnly')}</option></select>
        </label>
        <button className="btn" type="submit">{t('search.submit')}</button>
      </form>
      <p className="small muted" aria-live="polite">{t('search.count', { count: list.length })}</p>
      {list.length === 0 ? (
        <div className="empty"><strong>{t('search.noResults')}</strong><p style={{ margin: '6px 0 0' }}>{t('search.noResultsHelp')} <Link href={`/${locale}/similar`}>{t('nav.similar')}</Link></p></div>
      ) : (
        <ul className="rows">
          {list.slice((page - 1) * PER, page * PER).map(({ r }) => (
            <li key={r.slug}>
              <div>
                <h3><Link href={`/${locale}/ontologies/${r.slug}`} lang="en">{r.name}</Link><span className="prefix">{r.prefix}</span></h3>
                <Description r={r} t={t} locale={locale} clamp />
                <ResourceTags r={r} t={t} pubCount={pubCount.get(r.slug)} />
              </div>
              <div className="side">
                {r.stats && <span className="mono">{t('stats.short', { classes: r.stats.classes, properties: r.stats.properties })}</span>}
                {r.stats && <span className="split" aria-hidden="true"><i className="a" style={{ flex: Math.log10(r.stats.classes + 1) + 0.1 }} /><i className="b" style={{ flex: Math.log10(r.stats.properties + 1) + 0.1 }} /></span>}
                {relCount.get(r.slug) ? <span>{t('list.connections', { count: relCount.get(r.slug)! })}</span> : null}
                <CompareToggle slug={r.slug} add={t('compare.add')} remove={t('compare.remove')} full={t('compare.full')} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pages={pages} t={t} href={(p) => `/${locale}/ontologies${qs({ ...sp, page: p })}`} />
    </div>
  );
}
