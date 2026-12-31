import type { Metadata } from 'next';
import Link from 'next/link';
import { EXAMPLES, FLOWS } from '../../../../content/examples';
import StudioBoard from '@/components/studio/StudioBoard';
import { scenarios } from '@/components/studio/data';
import CaseFlow from '@/components/CaseFlow';
import { DEMO_CARDS, MED_USES, PLANT_USES } from '../../../../content/demos';
import { norm } from '@/lib/catalog';
import { getT, getLabels, isLocale } from '@/lib/i18n';
import { abs, breadcrumb, JsonLd, pageMeta, PUBLISHER, WRITTEN_LOCALES } from '@/lib/site';
import { LOCALE_NAMES } from '@/lib/locales';
import { Pager, pageContext, qs } from '@/lib/view';
import { dbOutline } from '@/lib/termdb';

type SP = { case?: string; q?: string; page?: string };
type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SP> };
const PER = 15;
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/cases', title: t('examples.title'), description: t('examples.lede'), locales: WRITTEN_LOCALES });
}

export default async function Examples({ params, searchParams }: Props) {
  const { locale, t, cat } = await pageContext(params);
  const sp = await searchParams;
  const lang = locale === 'ko' ? 'ko' : 'en';
  const cases = EXAMPLES[lang];
  // 레지스트리에 보고된 사용처: 같은 사용처를 여러 온톨로지가 보고한 경우 하나로 묶는다.
  const byUser = new Map<string, { url: string; items: { slug: string; prefix: string; description: string | null }[] }>();
  for (const r of cat.resources) for (const u of r.usages || []) {
    const key = u.user.replace(/\/$/, '');
    const e = byUser.get(key) || { url: u.user, items: [] };
    // 한 온톨로지가 같은 사용처를 두 번 보고하기도 한다(주소 끝의 / 차이 등). 한 번만 센다.
    if (!e.items.some((i) => i.slug === r.slug)) e.items.push({ slug: r.slug, prefix: r.prefix, description: u.description });
    byUser.set(key, e);
  }
  const q = norm((sp.q || '').slice(0, 100));
  const reported = [...byUser.values()].filter((e) => !q || norm(e.url).includes(q) || e.items.some((i) => norm(i.prefix) === q || norm(i.description || '').includes(q))).sort((a, b) => b.items.length - a.items.length || a.url.localeCompare(b.url));
  const pages = Math.max(1, Math.ceil(reported.length / PER));
  const page = Math.min(pages, Math.max(1, Number(sp.page) || 1));
  const scenario = scenarios.find(id => id === sp.case) ?? scenarios[0];
  const host = (u: string) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  // 데모 카드의 온톨로지: 데이터베이스에서 센 클래스 수(뼈대)를 함께 적고, 그 온톨로지의 클래스 그래프로 바로 간다.
  const demoSlugs = [...new Set([...PLANT_USES, ...DEMO_CARDS.flatMap((d) => d.uses), ...MED_USES])];
  const sizes = new Map(await Promise.all(demoSlugs.map(async (s2) => [s2, (await dbOutline(s2).catch(() => null))?.classes ?? cat.bySlug.get(s2)?.stats?.classes ?? null] as const)));
  return (
    <div className="wrap">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'ItemList', name: t('examples.title'), description: t('examples.lede'), url: abs(`/${lang}/cases`), numberOfItems: cases.length,
        itemListElement: cases.map((c, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'CreativeWork', name: c.name, description: `${c.built} ${c.meaning}`, creator: c.who, url: abs(`/${lang}/cases#${c.slug}`), sameAs: c.links[0]?.url, inLanguage: lang } })),
      }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('nav.cases'), `/${locale}/cases`]])} />
      <div className="page-head"><h1>{t('examples.title')}</h1><p>{t('examples.lede')}</p></div>
      {locale !== lang && <p className="notice">{t('translation.fallback', { language: LOCALE_NAMES[lang] })}</p>}
      <nav className="jump-links" aria-label={t('examples.title')}>
        <a href="#studio">{t('studioCase.title')}</a>
        <a href="#demos-h">{t('cases.demosTitle')}</a>
        <a href="#examples">{t('cases.othersTitle')}</a>
        <a href="#reported">{t('examples.registryTitle')}</a>
      </nav>
      <StudioBoard key={scenario} locale={locale} labels={await getLabels(locale, ['studioCase.'])}
        initial={scenario} query={{ ...(q && { q }), ...(page > 1 && { page }) }} />
      <section className="demos" aria-labelledby="demos-h">
        <h2 id="demos-h">{t('cases.demosTitle')}</h2>
        <p className="section-note">{t('cases.demosNote')}</p>
        <ul className="demo-cards">
          {[
            { path: 'plant-monitor', img: 'plant', title: t('fac.title'), domain: t('cases.plantDomain'), text: t('pc.purpose'), uses: PLANT_USES },
            ...DEMO_CARDS.map((d) => ({ path: d.path, img: d.img, title: d.text[lang].product, domain: d.text[lang].domain, text: d.text[lang].purpose, uses: d.uses })),
            { path: 'medication-safety', img: 'med', title: t('sim.title'), domain: t('cases.medDomain'), text: t('cases.medPurpose'), uses: MED_USES },
          ].map((d) => {
            const used = d.uses.map((s2) => cat.bySlug.get(s2)).filter((r) => !!r);
            return (
              <li key={d.path}>
                <Link href={`/${locale}/cases/${d.path}`}>
                  {/* 데모의 실제 화면을 찍은 그림(영어 화면, 밝은 바탕). */}
                  <span className="demo-shot"><img src={`/cases/${d.img}.webp`} alt="" width={1280} height={800} loading="lazy" /></span>
                  <span className="demo-meta"><h3>{d.title}</h3><span className="demo-domain">{d.domain}</span></span>
                  <p>{d.text}</p>
                </Link>
                {/* 이 데모가 쓴, 허브에 있는 온톨로지. 없으면 없다고 적는다. */}
                <p className="demo-uses"><span lang="en">{t('cases.refs')}</span>{used.length ? used.map((r) => <Link key={r!.slug} className="chip" href={`/${locale}/ontologies/${r!.slug}#graph`} title={r!.name}><span className="mono">{r!.prefix}</span>{sizes.get(r!.slug) ? <small>{t('cases.classes', { count: sizes.get(r!.slug)!.toLocaleString(locale) })}</small> : null}</Link>) : <span className="muted">{t('cases.noOntology')}</span>}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <h2 id="examples" className="demos-others">{t('cases.othersTitle')}</h2>
      <p className="notice">{t('examples.note')} {t('examples.artNote')}</p>
      <nav className="tags" aria-label={t('examples.title')} lang={lang}>{cases.map((c) => <a key={c.slug} className="tag" href={`#${c.slug}`}>{c.name}</a>)}</nav>

      <div className="cases" lang={lang}>
        {cases.map((c) => {
          const used = c.ontologies.map((s) => cat.bySlug.get(s)).filter((r) => !!r);
          const flow = FLOWS[c.slug];
          return (
            <article className="case" id={c.slug} key={c.slug}>
              <header>
                <span className="tag">{c.kind}</span>
                <h2>{c.name}</h2>
                <p className="muted">{c.who}</p>
              </header>
              {flow && <CaseFlow from={flow[lang].from} src={flow.src} via={used.length ? used.slice(0, 4).map((r) => r!.prefix) : [flow.via || 'RDF']} out={flow[lang].out} kind={flow.kind} lang={lang} />}
              <div className="case-text">
                <div><h3 lang={locale}>{t('examples.built')}</h3><p>{c.built}</p></div>
                <div><h3 lang={locale}>{t('examples.meaning')}</h3><p>{c.meaning}</p></div>
              </div>
              <footer>
                {used.length > 0 && <div className="chips"><span className="label" lang={locale}>{t('examples.uses')}</span>{used.map((r) => <Link key={r!.slug} className="chip" href={`/${locale}/ontologies/${r!.slug}`} title={r!.name}><span className="mono">{r!.prefix}</span></Link>)}</div>}
                <p className="small" lang={locale}>{t('examples.links')} {c.links.map((l, i) => <span key={l.url}>{i > 0 && ' · '}<a href={l.url} rel="noopener noreferrer" lang="en">{l.label}</a></span>)}</p>
              </footer>
            </article>
          );
        })}
      </div>

      <section className="section" id="reported">
        <h2>{t('examples.registryTitle')}</h2>
        <p className="section-note">{t('examples.registryNote', { count: byUser.size })}</p>
        <form className="filters" role="search" action="#reported">
          {sp.case && <input type="hidden" name="case" value={scenario} />}
          <label style={{ flex: '1 1 260px' }}>{t('search.label')}<input type="search" name="q" defaultValue={sp.q || ''} placeholder={t('examples.placeholder')} /></label>
          <button className="btn" type="submit">{t('search.submit')}</button>
        </form>
        <p className="small muted" aria-live="polite">{t('search.count', { count: reported.length })}</p>
        {reported.length === 0 ? <div className="empty"><strong>{t('search.noResults')}</strong></div> : (
          <ul className="rows">
            {reported.slice((page - 1) * PER, page * PER).map((e) => (
              <li key={e.url}>
                <div>
                  <h3>{/^https?:\/\//i.test(e.url) && URL.canParse(e.url)
                    ? <a className="mono" href={e.url} rel="noopener noreferrer">{host(e.url)}</a>
                    : <span className="mono">{e.url}</span>}</h3>
                  {e.items.filter((i) => i.description).slice(0, 2).map((i) => <p key={i.slug} className="desc" lang="en"><span className="prefix" style={{ marginLeft: 0, marginRight: 8 }}>{i.prefix}</span>{i.description}</p>)}
                  <div className="tags">{e.items.map((i) => <Link key={i.slug} className="tag mono" href={`/${locale}/ontologies/${i.slug}`}>{i.prefix}</Link>)}</div>
                </div>
                <div className="side"><span>{t('basis.obo_registry')}</span></div>
              </li>
            ))}
          </ul>
        )}
        <Pager page={page} pages={pages} t={t} href={(n) => `/${locale}/cases${qs({ ...sp, page: n })}#reported`} />
      </section>
    </div>
  );
}
