import type { Metadata } from 'next';
import Link from 'next/link';
import LayerArt from '@/components/LayerArt';
import OntologyMap from '@/components/OntologyMap';
import { ONTO_RELATIONS } from '@/lib/catalog';
import { domainColor } from '@/lib/domains';
import { EXAMPLES } from '../../../content/examples';
import { LESSONS } from '../../../content/learn';
import { PAGE_NAV } from '../../../content/pages';
import { READING } from '../../../content/reading';
import { mapLabels, mapStrings } from '@/lib/mapdata';
import { getT, isLocale } from '@/lib/i18n';
import { abs, JsonLd, pageMeta, PUBLISHER, SITE_NAME } from '@/lib/site';
import { domainLabel, pageContext } from '@/lib/view';

// 세 가지 쓰임을 한눈에 보여 주는 작은 그림. 색은 테마 변수를 따른다.
function Art({ kind }: { kind: 'find' | 'connect' | 'read' | 'ask' }) {
  const line = 'var(--border-2)', fg = 'var(--fg)';
  if (kind === 'find')
    return (
      <svg className="cell-art" viewBox="0 0 240 120" aria-hidden="true">
        <rect x="8" y="8" width="224" height="26" rx="6" fill="none" stroke={fg} strokeWidth="1.5" />
        <circle cx="24" cy="21" r="5" fill="none" stroke={fg} strokeWidth="1.5" /><path d="M28 25l5 5" stroke={fg} strokeWidth="1.5" />
        <rect x="42" y="17" width="70" height="8" rx="4" fill={fg} />
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(8 ${48 + i * 24})`}>
            <circle cx="6" cy="8" r="4" fill={['#0070f3', '#f5a623', '#e5484d'][i]} />
            <rect x="20" y="4" width={[120, 90, 140][i]} height="8" rx="4" fill={line} />
            <rect x={[176, 190, 164][i]} y="4" width={[48, 34, 60][i]} height="8" rx="4" fill={i === 0 ? fg : line} />
          </g>
        ))}
      </svg>
    );
  // 질문 목록 옆에 근거 수가 붙고, 아래에 답이 공리로 바뀌는 모양.
  if (kind === 'ask')
    return (
      <svg className="cell-art" viewBox="0 0 240 120" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(8 ${10 + i * 24})`}>
            <rect x="0" y="0" width="14" height="14" rx="3" fill={i < 2 ? fg : 'none'} stroke={fg} strokeWidth="1.5" />
            {i < 2 && <path d="M3.5 7.5l2.5 2.5 4.5-5" stroke="var(--bg)" strokeWidth="1.6" fill="none" />}
            <rect x="24" y="3" width={[118, 96, 132][i]} height="8" rx="4" fill={i < 2 ? fg : line} />
            <rect x={[176, 154, 190][i]} y="1" width="34" height="12" rx="6" fill="none" stroke={i === 0 ? '#0070f3' : line} strokeWidth="1.5" />
          </g>
        ))}
        <path d="M8 90H232" stroke={line} strokeWidth="1.5" strokeDasharray="4 4" />
        <rect x="8" y="98" width="66" height="14" rx="5" fill="var(--bg)" stroke={fg} strokeWidth="1.5" />
        <path d="M82 105h18m-5-4l5 4-5 4" stroke={fg} strokeWidth="1.5" fill="none" />
        <rect x="108" y="98" width="88" height="14" rx="5" fill="#0070f3" />
      </svg>
    );
  if (kind === 'connect')
    return (
      <svg className="cell-art" viewBox="0 0 240 120" aria-hidden="true">
        <path d="M50 60L110 30M50 60L110 90M110 30L190 60M110 90L190 60" stroke={fg} strokeWidth="1.5" fill="none" />
        <path d="M110 30L110 90M50 60L190 60" stroke={line} strokeWidth="1.5" strokeDasharray="4 4" fill="none" />
        <circle cx="50" cy="60" r="11" fill={fg} /><circle cx="110" cy="30" r="8" fill="var(--bg)" stroke={fg} strokeWidth="1.5" />
        <circle cx="110" cy="90" r="8" fill="var(--bg)" stroke={fg} strokeWidth="1.5" /><circle cx="190" cy="60" r="11" fill="#0070f3" />
      </svg>
    );
  return (
    <svg className="cell-art" viewBox="0 0 240 120" aria-hidden="true">
      <path d="M120 28V46M60 46H180M60 46V62M120 46V62M180 46V62M60 78V92M40 92H80M40 92V98M80 92V98" stroke={line} strokeWidth="1.5" fill="none" />
      <rect x="92" y="8" width="56" height="20" rx="6" fill={fg} />
      {[32, 92, 152].map((x) => <rect key={x} x={x} y="62" width="56" height="16" rx="5" fill="var(--bg)" stroke={fg} strokeWidth="1.5" />)}
      <rect x="18" y="98" width="44" height="14" rx="5" fill="var(--bg)" stroke={line} strokeWidth="1.5" /><rect x="68" y="98" width="44" height="14" rx="5" fill="var(--bg)" stroke={line} strokeWidth="1.5" />
    </svg>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, title: `${SITE_NAME} — ${t('site.tagline')}`, description: t('site.description'), absoluteTitle: true });
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale, t, cat } = await pageContext(params);
  const lessons = LESSONS[locale === 'ko' ? 'ko' : 'en'];
  const examples = EXAMPLES[locale === 'ko' ? 'ko' : 'en'];
  const parsed = cat.resources.filter((r) => r.check.status === 'parsed').length;
  const verified = cat.relations.filter((r) => ONTO_RELATIONS.includes(r.type)).length;
  const byDomain = new Map<string, number>();
  for (const r of cat.resources) byDomain.set(r.domain, (byDomain.get(r.domain) || 0) + 1);
  // 미분류는 분야가 아니므로 순위에서 맨 뒤로 보낸다.
  const domains = [...byDomain].sort((a, b) => Number(a[0] === 'unclassified') - Number(b[0] === 'unclassified') || b[1] - a[1]);
  const max = domains[0]?.[1] || 1;
  const n = (v: number) => v.toLocaleString(locale);
  return (
    <>
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: abs(`/${locale}`), inLanguage: locale, description: t('site.description'), publisher: PUBLISHER,
        potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: abs(`/${locale}/ontologies?q={search_term_string}`) }, 'query-input': 'required name=search_term_string' },
      }} />
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'DataCatalog', name: SITE_NAME, url: abs(`/${locale}`), description: t('site.description'), dateModified: cat.generatedAt.slice(0, 10), publisher: PUBLISHER,
        keywords: ['ontology', 'vocabulary', 'RDF', 'OWL', 'SKOS', 'SHACL', 'knowledge graph', 'linked data'],
      }} />
      <section className="hero gridbg">
        <div className="wrap">
          <Link className="pill" href={`/${locale}/ontologies`}><span className="dot" style={{ background: 'var(--ok)', margin: 0 }} /><b>{t('home.badge', { count: cat.resources.length })}</b></Link>
          <h1>{t('home.title')}</h1>
          <p className="lede">{t('site.description')}</p>
          <p className="small" style={{ marginTop: 10 }}><Link href={`/${locale}/blog/why-ontology`}>{PAGE_NAV[locale].why} →</Link></p>
          <form className="search" action={`/${locale}/ontologies`} role="search">
            <label className="sr" htmlFor="q">{t('search.label')}</label>
            <input id="q" type="search" name="q" placeholder={t('search.placeholder')} />
            <button className="btn" type="submit">{t('search.submit')}</button>
          </form>
          {/* 시작점: 찾는 것에서 만드는 것으로. 가장 많은 일을 대신해 주는 도구를 첫 화면에 둔다. */}
          <Link className="home-start" href={`/${locale}/make/from-data`}>
            <span className="home-start-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><ellipse cx="7" cy="5" rx="5" ry="2" /><path d="M2 5v6c0 1.1 2.2 2 5 2s5-.9 5-2V5" /><path d="M13 12h3" /><circle cx="19" cy="7" r="2.2" /><circle cx="19" cy="17" r="2.2" /><path d="M16 12h1.2M19 9.2v5.6" /></svg>
            </span>
            <span className="home-start-text"><b>{t('home.start.title')}</b><span>{t('home.start.note')}</span></span>
            <span className="home-start-go">{t('home.start.go')} →</span>
          </Link>
          <div className="frame">
            <div className="frame-bar">
              <span style={{ color: 'var(--fg)', fontWeight: 500 }}>{t('home.frame')}</span>
              <span className="spacer" />
              {domains.slice(0, 5).map(([d]) => <span key={d}><span className="dot" style={{ background: domainColor(d) }} />{domainLabel(t, d)}</span>)}
              <Link href={`/${locale}/map`}>{t('home.openMap')}</Link>
            </div>
            <div className="frame-body"><OntologyMap locale={locale} mode="hero" strings={mapStrings(t)} labels={await mapLabels(locale)} /></div>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 48 }}>
        <div className="wrap">
          <dl className="figures">
            <div><dt>{t('figure.ontologies')}</dt><dd>{n(cat.resources.length)}</dd></div>
            <div><dt>{t('figure.parsed')}</dt><dd>{n(parsed)}</dd></div>
            <div><dt>{t('figure.relations')}</dt><dd>{n(verified)}</dd></div>
            <div><dt>{t('figure.publications')}</dt><dd>{n(cat.publications.length)}</dd></div>
          </dl>
          <p className="small muted" style={{ marginTop: 10 }}>{t('figure.note')}</p>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2>{t('home.layers.title')}</h2>
          <p className="section-note">{t('home.layers.lede')}</p>
          <div className="layers">
            <LayerArt label={t('home.layers.alt')} />
            <ol className="layer-list">
              {([['apps', 'lab'], ['onto', 'ontologies'], ['data', 'learn/tables-to-graphs']] as const).map(([k, path]) => (
                <li key={k} className={k === 'onto' ? 'on' : undefined}>
                  <h3>{t(`layer.${k}.title`)}</h3>
                  <p>{t(`layer.${k}.body`)}</p>
                  <Link href={`/${locale}/${path}`}>{t(`layer.${k}.link`)} →</Link>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2>{t('home.waysTitle')}</h2>
          <div className="cells" style={{ marginTop: 20 }}>
            {([['find', 'ontologies'], ['connect', 'lab'], ['read', 'ontologies/prov-o'], ['ask', 'questions']] as const).map(([k, path]) => (
              <Link key={k} className="cell-link" href={`/${locale}/${path}`}>
                <Art kind={k} />
                <h3>{t(`way.${k}.title`)}</h3>
                <p>{t(`way.${k}.body`)}</p>
                <p style={{ marginTop: 12, color: 'var(--fg)', fontWeight: 500 }}>{t(`way.${k}.link`)} →</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap cols">
          <div>
            <h2>{t('home.domains')}</h2>
            <div style={{ marginTop: 16 }}>
              {domains.slice(0, 10).map(([d, count]) => (
                <Link key={d} className="hbar" href={`/${locale}/ontologies?domain=${d}`}>
                  <span>{domainLabel(t, d)}</span>
                  <span className="track"><i style={{ width: `${Math.max(3, (count / max) * 100)}%`, background: domainColor(d) }} /></span>
                  <span className="n">{n(count)}</span>
                </Link>
              ))}
            </div>
            <div className="tags" style={{ marginTop: 14 }}>
              {domains.slice(10).map(([d, count]) => <Link key={d} className="tag" href={`/${locale}/ontologies?domain=${d}`}><span className="dot" style={{ background: domainColor(d) }} />{domainLabel(t, d)}&nbsp;<span className="mono">{count}</span></Link>)}
            </div>
          </div>
          <div>
            <h2>{t('examples.title')}</h2>
            <p className="section-note">{t('examples.lede')}</p>
            <ul className="rows" lang={locale === 'ko' ? 'ko' : 'en'}>
              {examples.slice(0, 4).map((c) => (
                <li key={c.slug}>
                  <div>
                    <h3><Link href={`/${locale}/learn/examples#${c.slug}`}>{c.name}</Link></h3>
                    <p className="desc">{c.meaning}</p>
                    <div className="tags"><span className="tag">{c.kind}</span><span className="tag">{c.who}</span></div>
                  </div>
                </li>
              ))}
            </ul>
            <p style={{ marginTop: 14 }}><Link href={`/${locale}/learn/examples`}>{t('examples.more', { count: examples.length })}</Link></p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2>{t('learn.title')}</h2>
          <p className="section-note">{t('learn.lede')}</p>
          {/* 수업 여섯 개가 한 줄 다섯 칸에 하나 남지 않도록 세 칸씩 둔다. */}
          <div className="cells" lang={locale === 'ko' ? 'ko' : 'en'} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
            {lessons.slice(0, 6).map((l, i) => (
              <Link key={l.slug} className="cell-link" href={`/${locale}/learn/${l.slug}`}>
                <span className="label">{String(i + 1).padStart(2, '0')}</span>
                <h3 style={{ marginTop: 8 }}>{l.title}</h3>
                <p>{l.summary}</p>
              </Link>
            ))}
          </div>
          <p style={{ marginTop: 16 }} className="muted">{t('learn.homeNote')} <Link href={`/${locale}/learn`}>{t('learn.all', { count: lessons.length })}</Link> · <Link href={`/${locale}/learn#reading`}>{t('learn.homeReading', { count: READING.reduce((n, g) => n + g.items.length, 0) })}</Link></p>
        </div>
      </section>
    </>
  );
}
