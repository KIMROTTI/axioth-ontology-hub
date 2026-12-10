'use client';
// Pressbox: 기사에 단 태그와, 선수·팀·경기 사이의 관계만으로 주제 페이지가 채워지는 뉴스룸.
import { useMemo, useState } from 'react';
import AppShell, { type NavGroup } from './AppShell';
import { useHashPage } from './CaseModal';
import { ARTICLES, ENTITIES, TEXT, type Entity } from '../../content/demos/pressbox';

const NAV = ['desk', 'pages', 'model'] as const;
const fill = (s: string, v: Record<string, string | number | undefined>) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll(`{${k}}`, String(x ?? '')), s);
const E = new Map(ENTITIES.map((e) => [e.id, e]));
/** 태그 하나가 기사를 싣는 페이지들: 그 주제 자신, 선수의 소속 팀, 경기에 나온 두 팀. */
const reach = (tag: string): { page: string; via: 'tagged' | 'viaPlayer' | 'viaMatch' }[] => {
  const e = E.get(tag)!;
  return [{ page: tag, via: 'tagged' as const }, ...(e.kind === 'player' && e.team ? [{ page: e.team, via: 'viaPlayer' as const }] : []), ...(e.kind === 'match' ? [e.home!, e.away!].map((t) => ({ page: t, via: 'viaMatch' as const })) : [])];
};

export default function PressboxApp({ locale }: { locale: string }) {
  const lang = locale === 'ko' ? 'ko' : 'en';
  const T = TEXT[lang] as Record<string, string>;
  const [page] = useHashPage(NAV);
  const [tags, setTags] = useState<Record<string, string[]>>(() => Object.fromEntries(ARTICLES.map((a) => [a.id, a.tags])));
  const [topic, setTopic] = useState('t-harbor');
  const placements = useMemo(() => ARTICLES.flatMap((a) => { const seen = new Map<string, { page: string; via: string; tag: string }>(); for (const t of tags[a.id]) for (const r of reach(t)) if (!seen.has(r.page) || r.via === 'tagged') seen.set(r.page, { ...r, tag: t }); return [...seen.values()].map((p) => ({ ...p, a })); }), [tags]);
  const onPage = (id: string) => placements.filter((p) => p.page === id).sort((x, y) => y.a.date.localeCompare(x.a.date));
  const toggle = (a: string, t: string) => setTags((x) => ({ ...x, [a]: x[a].includes(t) ? x[a].filter((y) => y !== t) : [...x[a], t] }));
  const name = (id: string) => E.get(id)!.name[lang];
  const tagCount = Object.values(tags).reduce((n, x) => n + x.length, 0);
  const orphans = ARTICLES.filter((a) => tags[a.id].length === 0).length;
  const cur = E.get(topic)!;
  const nav: NavGroup[] = [{ items: [{ id: 'desk', label: T.nav_desk, icon: 'doc' }, { id: 'pages', label: T.nav_pages, icon: 'tag' }, { id: 'model', label: T.nav_model, icon: 'tree' }] }];
  const Kind = ({ e }: { e: Entity }) => <span className="ak-tag">{T[e.kind]}</span>;
  return (
    <AppShell locale={locale} theme="th-pressbox" brand="Pressbox" workspace={T.product} badge={T.badge} nav={nav} page={page} close={T.close} user="ED">
      {page === 'desk' && (
        <>
          <p className="ak-lede">{T.purpose}</p>
          <dl className="ak-kpis">
            <div><dt>{T.k_articles}</dt><dd>{ARTICLES.length}</dd></div><div><dt>{T.k_tags}</dt><dd>{tagCount}</dd></div>
            <div className="green"><dt>{T.k_placed}</dt><dd>{placements.length}</dd></div><div className={orphans ? 'amber' : undefined}><dt>{T.k_orphans}</dt><dd>{orphans}</dd></div>
          </dl>
          <section className="ak-panel"><div className="ak-scroll"><table className="ak-table">
            <thead><tr><th>{T.title}</th><th>{T.tags}</th><th>{T.appearsOn}</th></tr></thead>
            <tbody>{ARTICLES.map((a) => {
              const ps = placements.filter((p) => p.a.id === a.id);
              return (
                <tr key={a.id}><td>{a.title[lang]}<br /><span className="ak-dim ak-mono">{a.date}</span></td>
                  <td><div className="pb-tags">{tags[a.id].map((t) => <button key={t} type="button" className="ak-tag accent" onClick={() => toggle(a.id, t)} title={T.addTag}>{name(t)} ×</button>)}
                    <select className="ak-input pb-add" value="" aria-label={T.addTag} onChange={(e) => e.target.value && toggle(a.id, e.target.value)}><option value="">{T.addTag}</option>{ENTITIES.filter((e) => e.kind !== 'team' && !tags[a.id].includes(e.id)).map((e) => <option key={e.id} value={e.id}>{e.name[lang]}</option>)}</select></div></td>
                  <td>{ps.length === 0 ? <span className="ak-dim">{T.noTags}</span> : <div className="pb-tags">{ps.map((p) => <button key={p.page} type="button" className={`ak-tag ${p.via === 'tagged' ? '' : 'green'}`} onClick={() => { setTopic(p.page); location.hash = '/pages'; }}>{name(p.page)}</button>)}</div>}</td></tr>
              );
            })}</tbody>
          </table></div></section>
          <p className="ak-fine"><span className="ak-tag">{T.direct}</span> <span className="ak-tag green">{T.inferred}</span> {T.note}</p>
        </>
      )}
      {page === 'pages' && (
        <div className="ak-cols list">
          <section className="ak-panel"><ul className="ak-rows">{ENTITIES.map((e) => <li key={e.id}><button type="button" aria-pressed={e.id === topic} onClick={() => setTopic(e.id)}><span className="t">{e.name[lang]}<small>{T[e.kind]}</small></span><span className="ak-tag">{onPage(e.id).length}</span></button></li>)}</ul></section>
          <div className="ak-stack">
            <section className="ak-panel pb-hero"><Kind e={cur} /><h2>{cur.name[lang]}</h2>
              <p className="ak-dim">{cur.kind === 'player' ? `${T.r_playsFor}: ${name(cur.team!)}` : cur.kind === 'match' ? `${cur.date}, ${name(cur.home!)} / ${name(cur.away!)}` : `${T.squad}: ${ENTITIES.filter((e) => e.team === cur.id).map((e) => e.name[lang]).join(', ')}`}</p>
            </section>
            <section className="ak-panel"><div className="ak-panel-h"><h2>{fill(T.articles, { n: onPage(topic).length })}</h2></div>
              {onPage(topic).length === 0 ? <p className="ak-empty">{T.empty}</p> : <table className="ak-table"><thead><tr><th>{T.title}</th><th>{T.why}</th></tr></thead><tbody>{onPage(topic).map((p) => <tr key={p.a.id}><td>{p.a.title[lang]}<br /><span className="ak-dim ak-mono">{p.a.date}</span></td><td><span className={`ak-tag ${p.via === 'tagged' ? '' : 'green'}`}>{fill(T[p.via], { a: name(p.tag) })}</span></td></tr>)}</tbody></table>}
            </section>
          </div>
        </div>
      )}
      {page === 'model' && (
        <>
          <p className="ak-lede">{T.m_note}</p>
          <div className="ak-cols">
            <section className="ak-panel"><table className="ak-table"><thead><tr><th>{T.m_class}</th><th className="num">{T.m_count}</th></tr></thead><tbody>{(['team', 'player', 'match'] as const).map((k) => <tr key={k}><td>{T[k]}</td><td className="num">{ENTITIES.filter((e) => e.kind === k).length}</td></tr>)}<tr><td>{T.article}</td><td className="num">{ARTICLES.length}</td></tr></tbody></table></section>
            <section className="ak-panel"><table className="ak-table"><thead><tr><th>{T.m_from}</th><th>{T.m_rel}</th><th>{T.m_to}</th><th className="num">{T.m_count}</th></tr></thead><tbody>
              <tr><td>{T.player}</td><td>{T.r_playsFor}</td><td>{T.team}</td><td className="num">{ENTITIES.filter((e) => e.team).length}</td></tr>
              <tr><td>{T.match}</td><td>{T.r_home}</td><td>{T.team}</td><td className="num">{ENTITIES.filter((e) => e.home).length}</td></tr>
              <tr><td>{T.match}</td><td>{T.r_away}</td><td>{T.team}</td><td className="num">{ENTITIES.filter((e) => e.away).length}</td></tr>
              <tr><td>{T.article}</td><td>{T.r_about}</td><td>{T.player}, {T.match}</td><td className="num">{tagCount}</td></tr>
            </tbody></table></section>
          </div>
        </>
      )}
    </AppShell>
  );
}
