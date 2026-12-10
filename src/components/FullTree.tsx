'use client';
// 온톨로지의 수집한 용어 전체를 훑어보는 트리. 한 층씩 필요할 때 불러온다(/api/terms/<slug>/tree).
// 클래스와 속성을 나눠 보고, 이름으로 찾으면 그 용어까지 트리를 펼친다.
import { useCallback, useEffect, useRef, useState } from 'react';

type Item = { iri: string; label: string | null; kids: number; deprecated: boolean; kind: 'class' | 'property' };
type Level = { total: number; items: Item[] };
type Counts = { classes: number; properties: number; of: number; partial: boolean };
type S = Record<string, string>;
const fill = (s: string, v: Record<string, string | number>) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll(`{${k}}`, String(x)), s);
const tail = (iri: string) => iri.replace(/^.*[#/]/, '');

export default function FullTree({ slug, s, locale }: { slug: string; s: S; locale: string }) {
  const [kind, setKind] = useState<'class' | 'property'>('class');
  const [levels, setLevels] = useState<Record<string, Level>>({});
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [counts, setCounts] = useState<Counts | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ total: number; items: Item[]; byIdOnly?: boolean } | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const key = (k: string, parent: string | null) => `${k}|${parent ?? ''}`;

  const load = useCallback(async (k: 'class' | 'property', parent: string | null, offset = 0) => {
    const u = `/api/terms/${encodeURIComponent(slug)}/tree?kind=${k}${parent ? `&parent=${encodeURIComponent(parent)}` : ''}${offset ? `&offset=${offset}` : ''}`;
    const r = await fetch(u);
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as Level & { counts: Counts };
    setCounts(j.counts);
    setLevels((x) => { const prev = offset ? x[key(k, parent)]?.items || [] : []; return { ...x, [key(k, parent)]: { total: j.total, items: [...prev, ...j.items] } }; });
  }, [slug]);
  useEffect(() => { load('class', null).catch(() => setFailed(true)); load('property', null).catch(() => {}); }, [load]);

  const toggle = async (it: Item) => {
    const n = new Set(open);
    if (n.has(it.iri)) n.delete(it.iri); else { n.add(it.iri); if (!levels[key(it.kind, it.iri)]) await load(it.kind, it.iri).catch(() => {}); }
    setOpen(n);
  };
  // 찾은 용어까지 길을 따라 펼친다.
  const reveal = async (hit: Item) => {
    setKind(hit.kind);
    const pr = await fetch(`/api/terms/${encodeURIComponent(slug)}/tree?path=${encodeURIComponent(hit.iri)}`).then((r) => (r.ok ? r.json() : { path: [] }), () => ({ path: [] }));
    const n = new Set(open);
    for (const p of pr.path as string[]) { n.add(p); if (!levels[key(hit.kind, p)]) await load(hit.kind, p).catch(() => {}); }
    setOpen(n);
    setFocus(hit.iri);
    setFound(null);
    setTimeout(() => box.current?.querySelector(`[data-iri="${CSS.escape(hit.iri)}"]`)?.scrollIntoView({ block: 'center' }), 50);
  };
  useEffect(() => {
    if (q.trim().length < 2) { setFound(null); return; }
    const id = setTimeout(async () => {
      const r = await fetch(`/api/terms/${encodeURIComponent(slug)}/tree?q=${encodeURIComponent(q.trim())}`).catch(() => null);
      if (r?.ok) setFound(await r.json());
    }, 200);
    return () => clearTimeout(id);
  }, [q, slug]);

  const Branch = ({ k, parent }: { k: 'class' | 'property'; parent: string | null }) => {
    const lv = levels[key(k, parent)];
    if (!lv) return <li className="ft-wait">{s.loading}</li>;
    return (
      <>
        {lv.items.map((it) => (
          <li key={it.iri} data-iri={it.iri} className={focus === it.iri ? 'ft-focus' : undefined}>
            {it.kids ? <button type="button" className="ft-toggle" aria-expanded={open.has(it.iri)} onClick={() => toggle(it)}><span aria-hidden="true">{open.has(it.iri) ? '−' : '+'}</span></button> : <span className="ft-pad" />}
            {it.iri === 'urn:axioth:deprecated' ? <span className="ft-group">{s.obsolete}</span> : <a href={it.iri} target="_blank" rel="noopener noreferrer" className={it.deprecated ? 'ft-dep' : undefined} title={it.iri}>{it.label || tail(it.iri)}</a>}
            {it.label && <span className="ft-id">{tail(it.iri)}</span>}
            {it.kids > 0 && <span className="cnt">{it.kids.toLocaleString(locale)}</span>}
            {open.has(it.iri) && <ul><Branch k={k} parent={it.iri} /></ul>}
          </li>
        ))}
        {lv.items.length < lv.total && <li><button type="button" className="ft-more" onClick={() => load(k, parent, lv.items.length)}>{fill(s.more, { count: (lv.total - lv.items.length).toLocaleString(locale) })}</button></li>}
      </>
    );
  };

  if (failed) return null;
  const roots = levels[key(kind, null)];
  return (
    <div className="ft">
      <div className="ft-bar">
        <div className="seg" role="group" aria-label={s.title}>
          <button type="button" aria-pressed={kind === 'class'} onClick={() => setKind('class')}>{s.classes} {counts ? counts.classes.toLocaleString(locale) : ''}</button>
          <button type="button" aria-pressed={kind === 'property'} onClick={() => setKind('property')} disabled={counts?.properties === 0}>{s.properties} {counts ? counts.properties.toLocaleString(locale) : ''}</button>
        </div>
        <div className="ft-search">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={counts && counts.classes + counts.properties > 50000 ? s.searchId : s.search} aria-label={s.search} />
          {found && (
            <ul className="ft-found">
              {found.items.length === 0 ? <li className="muted">{found.byIdOnly ? s.byId : s.none}</li> : found.items.map((h) => (
                <li key={h.iri}><button type="button" onClick={() => reveal(h)}><span>{h.label || tail(h.iri)}</span><small>{h.kind === 'property' ? s.properties : s.classes} · {tail(h.iri)}</small></button></li>
              ))}
              {found.total > found.items.length && <li className="muted small">{fill(s.moreFound, { count: (found.total - found.items.length).toLocaleString(locale) })}</li>}
            </ul>
          )}
        </div>
      </div>
      {counts?.partial && <p className="notice small">{fill(s.partial, { known: counts.classes.toLocaleString(locale), total: counts.of.toLocaleString(locale) })}</p>}
      <div className="tree ft-tree" ref={box}>
        {roots && roots.total === 0 ? <p className="muted">{s.none}</p> : <ul><Branch k={kind} parent={null} /></ul>}
      </div>
    </div>
  );
}
