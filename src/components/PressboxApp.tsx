'use client';
// Pressbox: 기사에 단 태그와, 선수·팀·경기·리그 사이의 관계만으로 주제 페이지가 채워지는 뉴스룸.
// 관계의 이름은 허브가 수집한 BBC 온톨로지(Sport, Creative Work)의 것이다. 태그는 사용자가 바꾸므로 규칙은 브라우저에서 바로 계산한다.
import { useMemo, useState } from 'react';
import AppShell, { type NavGroup } from './AppShell';
import { useHashPage } from './CaseModal';
import { ARTICLES, CLASS, ENTITIES, TEXT, type Entity, type Kind, type Tag } from '../../content/demos/pressbox';

const NAV = ['desk', 'pages', 'coverage', 'model'] as const;
const fill = (s: string, v: Record<string, string | number | undefined>) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll(`{${k}}`, String(x ?? '')), s);
const E = new Map(ENTITIES.map((e) => [e.id, e]));
type Reach = { page: string; path: string[] };
/** 태그 하나에서 관계를 따라 닿는 페이지들. path는 따라간 속성의 이름이다(비어 있으면 그 주제 자신). */
function reach(id: string): Reach[] {
  const e = E.get(id)!;
  const out: Reach[] = [{ page: id, path: [] }];
  const league = (team: string, path: string[]) => { const l = E.get(team)!.league; if (l) out.push({ page: l, path: [...path, 'sport:competesIn'] }); };
  if (e.kind === 'player' && e.team) { out.push({ page: e.team, path: ['sport:hasCompetedFor'] }); league(e.team, ['sport:hasCompetedFor']); }
  if (e.kind === 'team') league(e.id, []);
  if (e.kind === 'match') {
    out.push({ page: e.home!, path: ['sport:homeCompetitor'] }, { page: e.away!, path: ['sport:awayCompetitor'] }, { page: e.round!, path: ['sport:isMatchOf'] });
    out.push({ page: E.get(e.round!)!.league!, path: ['sport:isMatchOf', 'sport:isRoundOf'] });
  }
  if (e.kind === 'round') out.push({ page: e.league!, path: ['sport:isRoundOf'] });
  return out;
}
const KINDS: Kind[] = ['league', 'round', 'match', 'team', 'player'];

export default function PressboxApp({ locale }: { locale: string }) {
  const lang = locale === 'ko' ? 'ko' : 'en';
  const T = TEXT[lang] as Record<string, string>;
  const [page] = useHashPage(NAV);
  const [tags, setTags] = useState<Record<string, Tag[]>>(() => Object.fromEntries(ARTICLES.map((a) => [a.id, a.tags])));
  const [story, setStory] = useState('a7');
  const [topic, setTopic] = useState('harbor');
  const name = (id: string) => E.get(id)!.name[lang];
  // 기사마다 실리는 페이지. 같은 페이지에 여러 길이 있으면 가장 짧은 길(직접 태그가 먼저)을 남긴다.
  const placements = useMemo(() => ARTICLES.flatMap((a) => {
    const best = new Map<string, { page: string; path: string[]; tag: Tag }>();
    for (const t of tags[a.id]) for (const r of reach(t.id)) { const cur = best.get(r.page); if (!cur || r.path.length < cur.path.length || (r.path.length === cur.path.length && t.as === 'about' && cur.tag.as !== 'about')) best.set(r.page, { ...r, tag: t }); }
    return [...best.values()].map((p) => ({ ...p, a }));
  }), [tags]);
  const onPage = (id: string) => placements.filter((p) => p.page === id).sort((x, y) => x.path.length - y.path.length || y.a.date.localeCompare(x.a.date));
  const setTag = (a: string, id: string, as: Tag['as'] | null) => setTags((x) => ({ ...x, [a]: [...x[a].filter((t) => t.id !== id), ...(as ? [{ id, as }] : [])] }));
  const tagCount = Object.values(tags).reduce((n, x) => n + x.length, 0);
  const orphans = ARTICLES.filter((a) => tags[a.id].length === 0).length;
  const cur = ARTICLES.find((a) => a.id === story)!;
  // 본문에 이름이 나오는데 아직 태그하지 않은 주제.
  const suggestions = ENTITIES.filter((e) => !tags[cur.id].some((t) => t.id === e.id) && (cur.body[lang].includes(e.name[lang]) || cur.title[lang].includes(e.name[lang]) || (e.kind === 'player' && cur.title[lang].includes(e.name[lang].split(' ').pop()!))));
  const ent = E.get(topic)!;
  const nav: NavGroup[] = [
    { title: T.g_desk, items: [{ id: 'desk', label: T.nav_desk, icon: 'doc', count: orphans }] },
    { title: T.g_site, items: [{ id: 'pages', label: T.nav_pages, icon: 'globe' }, { id: 'coverage', label: T.nav_coverage, icon: 'chart' }] },
    { title: T.g_model, items: [{ id: 'model', label: T.nav_model, icon: 'tree' }] },
  ];
  const Why = ({ p }: { p: { path: string[]; tag: Tag } }) => <span className={`ak-tag ${p.path.length ? 'green' : ''}`}>{fill(T.viaTag, { a: name(p.tag.id) })}{p.path.length > 0 && <span className="pb-path"> › {p.path.join(' › ')}</span>}</span>;
  const StoryCard = ({ p }: { p: (typeof placements)[number] }) => <li><button type="button" onClick={() => { setStory(p.a.id); location.hash = '/desk'; }}><b>{p.a.title[lang]}</b><span>{p.a.body[lang]}</span><small>{p.a.date} <Why p={p} /></small></button></li>;
  const matchesOf = (e: Entity) => ENTITIES.filter((m) => m.kind === 'match' && (e.kind === 'team' ? m.home === e.id || m.away === e.id : e.kind === 'round' ? m.round === e.id : e.kind === 'league' ? E.get(m.round!)!.league === e.id : m.id === e.id));

  return (
    <AppShell locale={locale} theme="th-pressbox" brand="Pressbox" workspace={T.product} badge={T.badge} nav={nav} page={page} close={T.close} user="ED">
      {page === 'desk' && (
        <>
          <dl className="ak-kpis">
            <div><dt>{T.k_articles}</dt><dd>{ARTICLES.length}</dd></div><div><dt>{T.k_tags}</dt><dd>{tagCount}</dd></div>
            <div className="green"><dt>{T.k_placed}</dt><dd>{placements.length}</dd></div><div className={orphans ? 'amber' : undefined}><dt>{T.k_orphans}</dt><dd>{orphans}</dd></div>
          </dl>
          <div className="ak-cols pb-desk">
            <section className="ak-panel"><div className="ak-panel-h"><h2>{T.stories}</h2></div>
              <ul className="ak-rows">{ARTICLES.map((a) => <li key={a.id}><button type="button" aria-pressed={a.id === story} onClick={() => setStory(a.id)}><span className={`ak-dot ${tags[a.id].length ? '' : 'amber'}`} aria-hidden="true" /><span className="t">{a.title[lang]}<small>{a.date}, {tags[a.id].length ? tags[a.id].map((t) => name(t.id)).join(', ') : T.noTags}</small></span></button></li>)}</ul>
            </section>
            <section className="ak-panel pb-editor">
              <p className="ak-fine">{cur.date}</p><h2>{cur.title[lang]}</h2><p className="pb-body">{cur.body[lang]}</p>
            </section>
            <div className="ak-stack">
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.tags}</h2></div>
                <div className="ak-panel-b pb-tagbox">
                  {tags[cur.id].length === 0 ? <p className="ak-dim">{T.noTags}</p> : tags[cur.id].map((t) => <p key={t.id}><span className={`ak-tag ${t.as === 'about' ? 'accent' : ''}`}>{T[t.as]}</span> <b>{name(t.id)}</b> <span className="ak-dim">{T[`kind_${E.get(t.id)!.kind}`]}</span><button type="button" className="ak-btn" onClick={() => setTag(cur.id, t.id, null)}>{T.remove}</button></p>)}
                </div>
                {suggestions.length > 0 && <div className="ak-panel-b pb-suggest"><p className="ak-fine">{T.suggested}</p>{suggestions.map((e) => <p key={e.id}><b>{e.name[lang]}</b> <span className="ak-dim">{T[`kind_${e.kind}`]}</span><span><button type="button" className="ak-btn primary" onClick={() => setTag(cur.id, e.id, 'about')}>{T.addAbout}</button><button type="button" className="ak-btn" onClick={() => setTag(cur.id, e.id, 'mentions')}>{T.addMention}</button></span></p>)}</div>}
              </section>
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.placements}</h2><span className="ak-tag">{placements.filter((p) => p.a.id === cur.id).length}</span></div>
                {placements.filter((p) => p.a.id === cur.id).length === 0 ? <p className="ak-empty">{T.none}</p> : <table className="ak-table"><tbody>{placements.filter((p) => p.a.id === cur.id).sort((x, y) => x.path.length - y.path.length).map((p) => <tr key={p.page} className="click" onClick={() => { setTopic(p.page); location.hash = '/pages'; }}><td><button type="button" className="ak-row-action">{name(p.page)}<br /><span className="ak-dim">{T[`kind_${E.get(p.page)!.kind}`]}</span></button></td><td>{p.path.length ? <span className="pb-path">{p.path.join(' › ')}</span> : <span className="ak-tag">{T.direct}</span>}</td></tr>)}</tbody></table>}
              </section>
            </div>
          </div>
          <p className="ak-fine">{T.note}</p>
        </>
      )}

      {page === 'pages' && (
        <div className="ak-cols list">
          <section className="ak-panel">{KINDS.map((k) => <div key={k}><p className="pb-group">{T[`kind_${k}`]}</p><ul className="ak-rows">{ENTITIES.filter((e) => e.kind === k).map((e) => <li key={e.id}><button type="button" aria-pressed={e.id === topic} onClick={() => setTopic(e.id)}><span className="t">{e.name[lang]}</span><span className="ak-tag">{onPage(e.id).length}</span></button></li>)}</ul></div>)}</section>
          <section className="ak-panel pb-site">
            <div className="pb-chrome"><span /><span /><span /><em>pressbox.example/{ent.kind}/{ent.id}</em><b>{T.preview}</b></div>
            <header style={{ background: ent.color || (ent.team && E.get(ent.team)!.color) || '#111' }}><span>{T[`kind_${ent.kind}`]}</span><h2>{ent.name[lang]}</h2>
              <p>{ent.kind === 'player' ? name(ent.team!) : ent.kind === 'match' ? `${ent.date}, ${name(ent.round!)}${ent.score ? `, ${ent.score}` : ''}` : ent.kind === 'team' ? name(ent.league!) : ent.kind === 'round' ? name(ent.league!) : ''}</p></header>
            <div className="pb-cols">
              <div><h3>{T.latest}</h3>{onPage(topic).length === 0 ? <p className="ak-empty">{T.empty}</p> : <ul className="pb-stories">{onPage(topic).map((p) => <StoryCard key={p.a.id} p={p} />)}</ul>}</div>
              <aside>
                {matchesOf(ent).length > 0 && <><h3>{T.fixtures}</h3><ul className="pb-fix">{matchesOf(ent).map((m) => <li key={m.id}><button type="button" onClick={() => setTopic(m.id)}><span>{name(m.home!)}</span><b>{m.score || T.upcoming}</b><span>{name(m.away!)}</span><small>{m.date}</small></button></li>)}</ul></>}
                {ent.kind === 'team' && <><h3>{T.squad}</h3><ul className="pb-list">{ENTITIES.filter((e) => e.team === ent.id).map((e) => <li key={e.id}><button type="button" onClick={() => setTopic(e.id)}>{e.name[lang]}</button></li>)}</ul></>}
                {ent.kind === 'league' && <><h3>{T.table}</h3><ul className="pb-list">{ENTITIES.filter((e) => e.kind === 'team' && e.league === ent.id).map((e) => <li key={e.id}><button type="button" onClick={() => setTopic(e.id)}>{e.name[lang]}</button></li>)}</ul></>}
              </aside>
            </div>
          </section>
        </div>
      )}

      {page === 'coverage' && (
        <>
          <p className="ak-lede">{T.cov_note}</p>
          <section className="ak-panel"><div className="ak-scroll"><table className="ak-table">
            <thead><tr><th>{T.page}</th><th /><th className="num">{T.cov_direct}</th><th className="num">{T.cov_inferred}</th><th>{T.cov_total}</th></tr></thead>
            <tbody>{ENTITIES.map((e) => { const ps = onPage(e.id); const d = ps.filter((p) => !p.path.length).length, inf = ps.length - d; return (
              <tr key={e.id} className="click" onClick={() => { setTopic(e.id); location.hash = '/pages'; }}><td><button type="button" className="ak-row-action">{e.name[lang]}</button></td><td className="ak-dim">{T[`kind_${e.kind}`]}</td><td className="num">{d}</td><td className="num">{inf}</td>
                <td>{ps.length === 0 ? <span className="ak-tag amber">{T.cov_gap}</span> : <span className="pb-cov"><span style={{ width: `${d * 22}px` }} /><i style={{ width: `${inf * 22}px` }} /> <b>{ps.length}</b></span>}</td></tr>
            ); })}</tbody>
          </table></div></section>
        </>
      )}

      {page === 'model' && (() => {
        const props: [string, string, string, number][] = [
          ['cwork:about', 'cwork:CreativeWork', 'core:Thing', Object.values(tags).flat().filter((t) => t.as === 'about').length], ['cwork:mentions', 'cwork:CreativeWork', 'core:Thing', Object.values(tags).flat().filter((t) => t.as === 'mentions').length],
          ['sport:hasCompetedFor', 'sport:Person', 'sport:CompetitiveSportingOrganisation', ENTITIES.filter((e) => e.kind === 'player').length], ['sport:competesIn', 'sport:CompetitiveSportingOrganisation', 'sport:LeagueCompetition', ENTITIES.filter((e) => e.kind === 'team').length],
          ['sport:homeCompetitor', 'sport:Match', 'sport:CompetitiveSportingOrganisation', ENTITIES.filter((e) => e.kind === 'match').length], ['sport:awayCompetitor', 'sport:Match', 'sport:CompetitiveSportingOrganisation', ENTITIES.filter((e) => e.kind === 'match').length],
          ['sport:isMatchOf', 'sport:Match', 'sport:Round', ENTITIES.filter((e) => e.kind === 'match').length], ['sport:isRoundOf', 'sport:Round', 'sport:LeagueCompetition', ENTITIES.filter((e) => e.kind === 'round').length],
        ];
        return (
          <>
            <p className="ak-lede">{T.m_note} {[['sport', 'Sport Ontology'], ['cwork', 'Creative Work Ontology'], ['bbccore', 'Core Concepts']].map(([slug, n], i) => <span key={slug}>{i > 0 && ', '}<a href={`/${locale}/ontologies/${slug}`}>{n}</a></span>)}</p>
            <div className="ak-cols">
              <section className="ak-panel ak-scroll"><table className="ak-table"><thead><tr><th>{T.m_class}</th><th /><th className="num">{T.m_count}</th></tr></thead><tbody>
                <tr><td className="ak-mono">cwork:CreativeWork</td><td className="ak-dim">{T.k_articles}</td><td className="num">{ARTICLES.length}</td></tr>
                {KINDS.map((k) => <tr key={k}><td className="ak-mono">{CLASS[k]}</td><td className="ak-dim">{T[`kind_${k}`]}</td><td className="num">{ENTITIES.filter((e) => e.kind === k).length}</td></tr>)}
              </tbody></table></section>
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.m_rules}</h2></div><ol className="pb-rules">{[1, 2, 3, 4, 5].map((n) => <li key={n}>{T[`rule_${n}`]}</li>)}</ol></section>
            </div>
            <section className="ak-panel"><div className="ak-scroll"><table className="ak-table"><thead><tr><th>{T.m_prop}</th><th>{T.m_from}</th><th>{T.m_to}</th><th className="num">{T.m_count}</th></tr></thead><tbody>{props.map(([p, d, r, n]) => <tr key={p}><td className="ak-mono">{p}</td><td className="ak-mono ak-dim">{d}</td><td className="ak-mono ak-dim">{r}</td><td className="num">{n}</td></tr>)}</tbody></table></div></section>
          </>
        );
      })()}
    </AppShell>
  );
}
