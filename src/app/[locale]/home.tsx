import Link from 'next/link';
import StudioLinks from '@/components/studio/StudioLinks';
import LayerArt from '@/components/LayerArt';
import LivingMap, { type LivingMapText } from '@/components/LivingMap';
import { ONTO_RELATIONS } from '@/lib/catalog';
import { domainColor } from '@/lib/domains';
import { formatDate } from '@/lib/i18n';
import { abs, JsonLd, PUBLISHER, SITE_NAME } from '@/lib/site';
import { domainLabel, pageContext } from '@/lib/view';
import { EXAMPLES } from '../../../content/examples';
import { LESSONS } from '../../../content/learn';
import { READING } from '../../../content/reading';
import './home.css';

// 홈 화면.
//   히어로: 살아 있는 지도(src/components/LivingMap.tsx). 점 하나가 온톨로지, 선 하나가 재사용 관계다.
//   그 아래: 할 수 있는 것 → 숫자 → 분야 → 사례 → 왜 온톨로지인가 → 배우기.
//           지도를 본 사람에게 "여기서 뭘 할 수 있나"를 먼저 답하고, "왜 필요한가"는 배우기 바로 앞에 둔다.
//   숫자: 히어로 제목과 같은 수(온톨로지 수)는 되풀이하지 않는다.
// 문구는 messages의 hm.* 에 네 언어로 있다. 사례와 수업은 한국어와 영어로만 있어서 그 밖의 언어에서는 영어로 나온다.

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


// 사례 카드 옆의 작은 그림. 그 사례가 한 일을 한눈에 보여 준다. 실제 로고를 흉내 내지 않고 하는 일을 그린다.
//   schema-org-search: 검색 결과 한 건에 별점과 가격이 붙은 모양
//   wikidata: 누구나 점과 선을 보태는 그래프 (새로 보탠 것은 파란 점선)
//   gene-ontology: 서로 다른 종(모양이 다른 셋)이 같은 용어 하나를 가리키는 모양
//   cellxgene: 연구실 세 곳의 표가 한 장의 점 그림으로 합쳐지는 모양
function CaseArt({ slug }: { slug: string }) {
  const line = 'var(--border-2)', fg = 'var(--fg)', blue = '#0070f3', amber = '#f5a623';
  const star = 'M0 -6.5L1.9 -2.1 6.6 -1.7 3 1.4 4.1 6 0 3.5 -4.1 6 -3 1.4 -6.6 -1.7 -1.9 -2.1Z';
  let body = null;
  if (slug === 'schema-org-search')
    body = (
      <>
        <rect x="6" y="8" width="108" height="80" rx="8" fill="none" stroke={line} strokeWidth="1.5" />
        <rect x="16" y="19" width="34" height="5" rx="2.5" fill={line} />
        <rect x="16" y="30" width="72" height="8" rx="4" fill={blue} />
        {[0, 1, 2, 3, 4].map((i) => <path key={i} d={star} transform={`translate(${23 + i * 15} 54)`} fill={i < 4 ? amber : 'none'} stroke={amber} strokeWidth="1.2" strokeLinejoin="round" />)}
        <rect x="16" y="68" width="38" height="12" rx="6" fill={fg} />
        <rect x="60" y="71" width="40" height="6" rx="3" fill={line} />
      </>
    );
  else if (slug === 'wikidata')
    body = (
      <>
        <path d="M60 48L24 22M60 48L26 74M60 48L96 70M24 22L26 74" stroke={fg} strokeWidth="1.5" fill="none" />
        <path d="M60 48L94 22" stroke={blue} strokeWidth="1.5" strokeDasharray="4 3" fill="none" />
        <circle cx="60" cy="48" r="10" fill={fg} />
        {[[24, 22], [26, 74], [96, 70]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="7" fill="var(--bg)" stroke={fg} strokeWidth="1.5" />)}
        <circle cx="94" cy="22" r="9" fill={blue} />
        <path d="M94 17.5v9M89.5 22h9" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
      </>
    );
  else if (slug === 'gene-ontology')
    body = (
      <>
        <path d="M30 18C56 18 54 48 76 48M30 48H76M30 78C56 78 54 48 76 48" stroke={line} strokeWidth="1.5" fill="none" />
        <circle cx="20" cy="18" r="9" fill="var(--bg)" stroke={fg} strokeWidth="1.5" />
        <rect x="11" y="39" width="18" height="18" rx="4" fill="var(--bg)" stroke={fg} strokeWidth="1.5" />
        <path d="M20 68L30 86H10Z" fill="var(--bg)" stroke={fg} strokeWidth="1.5" strokeLinejoin="round" />
        <rect x="74" y="38" width="40" height="20" rx="10" fill={blue} />
        <rect x="83" y="45" width="22" height="6" rx="3" fill="#fff" />
      </>
    );
  else if (slug === 'cellxgene')
    body = (
      <>
        {[8, 38, 68].map((y, i) => (
          <g key={y}>
            <rect x="6" y={y} width="30" height="20" rx="4" fill="var(--bg)" stroke={fg} strokeWidth="1.5" />
            <rect x="11" y={y + 5} width="14" height="3" rx="1.5" fill={[blue, amber, '#e5484d'][i]} /><rect x="11" y={y + 12} width="20" height="3" rx="1.5" fill={line} />
            <path d={`M38 ${y + 10}L54 48`} stroke={line} strokeWidth="1.5" fill="none" />
          </g>
        ))}
        <rect x="54" y="12" width="60" height="72" rx="8" fill="none" stroke={fg} strokeWidth="1.5" />
        {[[66, 28, 0], [74, 34, 0], [68, 40, 1], [78, 25, 2], [96, 34, 1], [102, 42, 0], [92, 44, 2], [100, 30, 1], [72, 62, 2], [80, 70, 1], [86, 62, 0], [78, 58, 2], [98, 66, 0]].map(([x, y, c]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3" fill={[blue, amber, '#e5484d'][c]} />)}
      </>
    );
  if (!body) return null;
  return <svg className="hn-case-art" viewBox="0 0 120 96" aria-hidden="true">{body}</svg>;
}

export async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale, t, cat } = await pageContext(params);
  const lang = locale === 'ko' ? 'ko' : 'en';
  const lessons = LESSONS[lang], examples = EXAMPLES[lang];
  const parsed = cat.resources.filter((r) => r.check.status === 'parsed').length;
  const relations = cat.relations.filter((r) => ONTO_RELATIONS.includes(r.type)).length;
  // 미분류는 분야가 아니므로 세지 않는다.
  const byDomain = new Map<string, number>();
  for (const r of cat.resources) if (r.domain !== 'unclassified') byDomain.set(r.domain, (byDomain.get(r.domain) || 0) + 1);
  const domains = [...byDomain].sort((a, b) => b[1] - a[1]);
  const max = domains[0]?.[1] || 1;
  const n = (v: number) => v.toLocaleString(locale);
  const L = (path: string) => `/${locale}${path}`;
  const date = formatDate(cat.generatedAt, locale);
  const ways = [['find', '/ontologies'], ['connect', '/make/check'], ['read', '/ontologies/prov-o'], ['ask', '/make/questions']] as const;
  // 히어로의 문구. 브라우저에서 값을 끼워 넣는 자리({n}, {prefix})는 그대로 남겨 넘긴다.
  const hero: LivingMapText = {
    keys: t('map.keys'),
    eyebrow: t('hm.pill', { date }), title: t('hm.title', { count: cat.resources.length }).split('|'), body: t('hm.body'),
    search: t('hm.search'), searchLabel: t('hm.searchLabel'), go: t('hm.go'), scroll: t('hm.scroll'),
    links: t('hm.links', { n: '{n}' }), linked: t('hm.linked', { n: '{n}' }), neighbours: t('hm.neighbours'), open: t('hm.open', { prefix: '{prefix}' }),
    back: t('hm.back'), picked: t('hm.picked'), fields: t('hm.fields'),
  };
  // 히어로의 범례: 온톨로지가 많은 분야 여섯 개. 색은 지도와 같은 규칙이다.
  const legend = domains.slice(0, 6).map(([code, count]) => ({ code, label: domainLabel(t, code), count, color: domainColor(code) }));

  return (
    <div className="hn">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: abs(`/${locale}`), inLanguage: locale, description: t('site.description'), publisher: PUBLISHER,
        potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: abs(`/${locale}/ontologies?q={search_term_string}`) }, 'query-input': 'required name=search_term_string' },
      }} />
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'DataCatalog', name: SITE_NAME, url: abs(`/${locale}`), description: t('site.description'), dateModified: cat.generatedAt.slice(0, 10), publisher: PUBLISHER,
        keywords: ['ontology', 'vocabulary', 'RDF', 'OWL', 'SKOS', 'SHACL', 'knowledge graph', 'linked data'],
      }} />
      <LivingMap locale={locale} text={hero} count={cat.resources.length} legend={legend} />

      {/* 1. 할 수 있는 것: 같은 크기의 카드 넷이 아니라 줄 넷으로 적는다. 왼쪽에 그림, 가운데에 하는 일, 오른쪽에 가는 곳. */}
      <section className="section">
        <div className="wrap">
          <h2>{t('hm.ways')}</h2>
          <ul className="hn-rows">
            {ways.map(([k, path]) => (
              <li key={k}>
                <Link href={L(path)}>
                  <Art kind={k} />
                  <h3>{t(`way.${k}.title`)}</h3>
                  <p>{t(`hm.way.${k}`)}</p>
                  <span className="go">{t(`way.${k}.link`)} <span aria-hidden="true">→</span></span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="hn-aside">{t('hm.mcp')} <Link href={L('/mcp')}>{t('hm.mcpLink')} →</Link></p>
        </div>
      </section>

      {/* 2. 숫자: 큰 숫자 네 칸 대신 한 문장으로 말한다. 숫자마다 그것을 볼 수 있는 화면으로 가는 링크다. 히어로에 있는 수(온톨로지 수)는 되풀이하지 않는다. */}
      <section className="section">
        <div className="wrap">
          <p className="hn-statement">
            {t('hm.statement', { parsed: '{parsed}', relations: '{relations}', publications: '{publications}', fields: '{fields}' }).split(/(\{\w+\})/).map((part, i) => {
              const hit = ({ '{parsed}': [parsed, '/ontologies'], '{relations}': [relations, '/map'], '{publications}': [cat.publications.length, '/publications'], '{fields}': [domains.length, '#fields'] } as Record<string, [number, string]>)[part];
              return hit ? <Link key={i} href={hit[1].startsWith('#') ? hit[1] : L(hit[1])}>{n(hit[0])}</Link> : part;
            })}
          </p>
          <p className="small muted" style={{ marginTop: 14 }}>{t('hm.statsNote', { date })}</p>
        </div>
      </section>

      {/* 3. 분야 */}
      <section className="section" id="fields">
        <div className="wrap">
          <h2>{t('home.domains')}</h2>
          <p className="section-note">{t('hm.fieldsNote')}</p>
          <div className="hn-bars">
            {domains.slice(0, 10).map(([d, count]) => (
              <Link key={d} className="hbar" href={L(`/ontologies?domain=${d}`)}>
                <span>{domainLabel(t, d)}</span>
                <span className="track"><i style={{ width: `${Math.max(3, (count / max) * 100)}%`, background: domainColor(d) }} /></span>
                <span className="n">{n(count)}</span>
              </Link>
            ))}
          </div>
          <p className="hn-more"><Link className="btn ghost" href={L('/ontologies')}>{t('hm.allFields', { n: domains.length })} <span aria-hidden="true">→</span></Link></p>
        </div>
      </section>

      {/* 4. 사례 */}
      <section className="section">
        <div className="wrap">
          <h2>{t('examples.title')}</h2>
          <p className="section-note">{t('examples.lede')}</p>
          <StudioLinks locale={locale} t={t} />
          <div className="cells hn-cases" lang={lang}>
            {examples.slice(0, 4).map((x) => (
              <Link key={x.slug} className="cell-link" href={L(`/cases#${x.slug}`)}>
                <CaseArt slug={x.slug} />
                <div className="hn-case-text">
                  <h3>{x.name}</h3>
                  <p>{x.meaning}</p>
                  <p className="go tags"><span className="tag">{x.kind}</span><span className="tag">{x.who}</span></p>
                </div>
              </Link>
            ))}
          </div>
          <p className="hn-more"><Link className="btn ghost" href={L('/cases')}>{t('hm.allCases', { n: examples.length })} <span aria-hidden="true">→</span></Link></p>
        </div>
      </section>

      {/* 5. 왜 온톨로지인가: 글 왼쪽, 그림 오른쪽 (히어로와 같은 방향) */}
      <section className="section">
        <div className="wrap">
          <h2>{t('home.layers.title')}</h2>
          <p className="section-note">{t('home.layers.lede')}</p>
          <div className="layers hn-layers">
            <LayerArt label={t('home.layers.alt')} />
            <ol className="layer-list">
              {([['apps', '/make/check'], ['onto', '/ontologies'], ['data', '/learn/tables-to-graphs']] as const).map(([k, path]) => (
                <li key={k} className={k === 'onto' ? 'on' : undefined}>
                  <h3>{t(`layer.${k}.title`)}</h3>
                  <p>{t(`layer.${k}.body`)}</p>
                  <Link href={L(path)}>{t(`layer.${k}.link`)} →</Link>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* 6. 배우기 */}
      <section className="section hn-last">
        <div className="wrap">
          <h2>{t('learn.title')}</h2>
          <p className="section-note">{t('learn.lede')}</p>
          <div className="cells" lang={lang} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
            {lessons.slice(0, 6).map((l, i) => (
              <Link key={l.slug} className="cell-link" href={L(`/learn/${l.slug}`)}>
                <span className="label">{String(i + 1).padStart(2, '0')}</span>
                <h3 style={{ marginTop: 8 }}>{l.title}</h3>
                <p>{l.summary}</p>
              </Link>
            ))}
          </div>
          <p className="hn-more">
            <Link className="btn" href={L('/learn')}>{t('hm.allLessons', { n: lessons.length })} <span aria-hidden="true">→</span></Link>
            <Link className="btn ghost" href={L('/learn#reading')}>{t('hm.reading', { n: READING.reduce((a, g) => a + g.items.length, 0) })}</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
