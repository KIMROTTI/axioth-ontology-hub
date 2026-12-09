import Link from 'next/link';
import type { ReactNode } from 'react';
import LayerArt from '@/components/LayerArt';
import { ONTO_RELATIONS } from '@/lib/catalog';
import { domainColor } from '@/lib/domains';
import { domainLabel, pageContext } from '@/lib/view';
import { EXAMPLES } from '../../../content/examples';
import { LESSONS } from '../../../content/learn';
import { READING } from '../../../content/reading';
import { Art } from './home-view';

// 브랜딩 시안의 홈 본문. 히어로(살아 있는 지도) 아래의 섹션을 지금 홈(home-view.tsx)에서 다시 짰다.
//   순서: 할 수 있는 것 → 숫자 → 분야 → 사례 → 왜 온톨로지인가 → 배우기.
//         지도를 본 사람에게 "여기서 뭘 할 수 있나"를 먼저 답하고, "왜 필요한가"는 배우기 바로 앞에 둔다.
//   숫자: 히어로 제목과 같은 수(온톨로지 수)는 되풀이하지 않는다.
//   분야와 사례: 한 섹션에 나란히 있던 것을 둘로 나눴다. 분야는 막대만 남기고, 사례는 설명이 잘리지 않게 넓게 폈다.
// 시안이라 새로 쓴 문구는 이 파일에 둔다(한국어, 영어). 채택하면 messages로 옮기고 네 언어로 쓴다.
const COPY = {
  ko: {
    ways: '찾고, 잇고, 읽고, 묻기', waysNote: '공개 온톨로지로 할 수 있는 네 가지입니다.',
    way: {
      find: '이름·접두어·분야로 찾고 라이선스, 저장소, 파싱 상태로 좁힙니다.',
      connect: '내 온톨로지를 넣으면 어떤 공개 온톨로지를 이미 쓰는지, 무엇이 가까운지 보여 줍니다.',
      read: '클래스와 속성을 그래프로 보고, 중심 개념과 예시 문장을 뽑아 읽습니다.',
      ask: '목적을 적으면 역량 질문 초안을 만들고, 질문 보드로 범위와 진척을 봅니다.',
    },
    mcp: '코딩 에이전트에서 바로 쓰려면', mcpLink: 'MCP로 연결하기',
    figures: { parsed: '전체 용어를 읽은 온톨로지', relations: '온톨로지 사이의 관계', publications: '연결된 논문·표준', fields: '분야' },
    fields: '분야별로 보기', fieldsNote: '온톨로지가 많은 분야 열 개입니다. 막대를 누르면 그 분야의 목록이 열립니다.', allFields: '분야 {n}개 모두 보기',
    allCases: '사례 {n}건 모두 보기', allLessons: '수업 {n}개 모두 보기', reading: '논문·책 {n}건',
  },
  en: {
    ways: 'Find, connect, read, ask', waysNote: 'Four things you can do with public ontologies.',
    way: {
      find: 'Search by name, prefix or field, then narrow by licence, repository and parse status.',
      connect: 'Drop in your ontology to see which public ontologies it already uses and which are close.',
      read: 'See classes and properties as a graph, with the central concepts and example statements.',
      ask: 'Write a purpose to draft competency questions, then watch scope and progress on the question board.',
    },
    mcp: 'To use it from a coding agent,', mcpLink: 'connect over MCP',
    figures: { parsed: 'Ontologies read in full', relations: 'Relations between ontologies', publications: 'Linked papers and standards', fields: 'Fields' },
    fields: 'Browse by field', fieldsNote: 'The ten fields with the most ontologies. Select a bar to open that field.', allFields: 'See all {n} fields',
    allCases: 'See all {n} cases', allLessons: 'See all {n} lessons', reading: '{n} papers and books',
  },
};
const fill = (s: string, n: number) => s.replace('{n}', String(n));

export async function HomeNext({ params, hero }: { params: Promise<{ locale: string }>; hero: ReactNode }) {
  const { locale, t, cat } = await pageContext(params);
  const lang = locale === 'ko' ? 'ko' : 'en';
  const c = COPY[lang];
  const lessons = LESSONS[lang], examples = EXAMPLES[lang];
  const parsed = cat.resources.filter((r) => r.check.status === 'parsed').length;
  const relations = cat.relations.filter((r) => ONTO_RELATIONS.includes(r.type)).length;
  const byDomain = new Map<string, number>();
  for (const r of cat.resources) if (r.domain !== 'unclassified') byDomain.set(r.domain, (byDomain.get(r.domain) || 0) + 1);
  const domains = [...byDomain].sort((a, b) => b[1] - a[1]);
  const max = domains[0]?.[1] || 1;
  const n = (v: number) => v.toLocaleString(locale);
  const L = (path: string) => `/${locale}${path}`;
  const ways = [['find', '/ontologies'], ['connect', '/make/check'], ['read', '/ontologies/prov-o'], ['ask', '/make/questions']] as const;

  return (
    <div className="hn">
      {hero}

      {/* 1. 할 수 있는 것 */}
      <section className="section">
        <div className="wrap">
          <h2>{c.ways}</h2>
          <p className="section-note">{c.waysNote}</p>
          <div className="cells hn-ways">
            {ways.map(([k, path]) => (
              <Link key={k} className="cell-link" href={L(path)}>
                <Art kind={k} />
                <h3>{t(`way.${k}.title`)}</h3>
                <p>{c.way[k]}</p>
                <p className="go">{t(`way.${k}.link`)} <span aria-hidden="true">→</span></p>
              </Link>
            ))}
          </div>
          <p className="hn-aside">{c.mcp} <Link href={L('/mcp')}>{c.mcpLink} →</Link></p>
        </div>
      </section>

      {/* 2. 숫자: 히어로에 없는 것만 */}
      <section className="section">
        <div className="wrap">
          <dl className="figures">
            <div><dt>{c.figures.parsed}</dt><dd>{n(parsed)}</dd></div>
            <div><dt>{c.figures.relations}</dt><dd>{n(relations)}</dd></div>
            <div><dt>{c.figures.publications}</dt><dd>{n(cat.publications.length)}</dd></div>
            <div><dt>{c.figures.fields}</dt><dd>{n(domains.length)}</dd></div>
          </dl>
          <p className="small muted" style={{ marginTop: 10 }}>{t('figure.note')}</p>
        </div>
      </section>

      {/* 3. 분야 */}
      <section className="section">
        <div className="wrap">
          <h2>{c.fields}</h2>
          <p className="section-note">{c.fieldsNote}</p>
          <div className="hn-bars">
            {domains.slice(0, 10).map(([d, count]) => (
              <Link key={d} className="hbar" href={L(`/ontologies?domain=${d}`)}>
                <span>{domainLabel(t, d)}</span>
                <span className="track"><i style={{ width: `${Math.max(3, (count / max) * 100)}%`, background: domainColor(d) }} /></span>
                <span className="n">{n(count)}</span>
              </Link>
            ))}
          </div>
          <p className="hn-more"><Link className="hn-btn" href={L('/ontologies')}>{fill(c.allFields, domains.length)} <span aria-hidden="true">→</span></Link></p>
        </div>
      </section>

      {/* 4. 사례 */}
      <section className="section">
        <div className="wrap">
          <h2>{t('examples.title')}</h2>
          <p className="section-note">{t('examples.lede')}</p>
          <div className="cells hn-cases" lang={lang}>
            {examples.slice(0, 4).map((x) => (
              <Link key={x.slug} className="cell-link" href={L(`/cases#${x.slug}`)}>
                <h3>{x.name}</h3>
                <p>{x.meaning}</p>
                <p className="go tags"><span className="tag">{x.kind}</span><span className="tag">{x.who}</span></p>
              </Link>
            ))}
          </div>
          <p className="hn-more"><Link className="hn-btn" href={L('/cases')}>{fill(c.allCases, examples.length)} <span aria-hidden="true">→</span></Link></p>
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
            <Link className="hn-btn primary" href={L('/learn')}>{fill(c.allLessons, lessons.length)} <span aria-hidden="true">→</span></Link>
            <Link className="hn-btn" href={L('/learn#reading')}>{fill(c.reading, READING.reduce((a, g) => a + g.items.length, 0))}</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
