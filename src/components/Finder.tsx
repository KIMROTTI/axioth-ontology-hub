'use client';
import Link from 'next/link';
import { useState } from 'react';

type Result = { recognized: string[]; ontologies: { slug: string; name: string; prefix: string; repository: string | null; score: number; shared: string[] }[]; publications: { slug: string; title: string; year: number | null; score: number; shared: string[] }[] };
type Strings = { label: string; placeholder: string; submit: string; loading: string; error: string; tooShort: string; recognized: string; ontologies: string; publications: string; repo: string; shared: string; none: string; sample: string; sampleText: string };

export default function Finder({ locale, strings }: { locale: string; strings: Strings }) {
  const [text, setText] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'error' | 'short'>('idle');
  const [res, setRes] = useState<Result | null>(null);
  const run = async (value: string) => {
    if (value.trim().length < 3) { setState('short'); return; }
    setState('loading');
    try {
      const r = await fetch('/api/similar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: value }) });
      if (!r.ok) throw new Error();
      setRes(await r.json());
      setState('idle');
    } catch { setState('error'); }
  };
  const max = Math.max(0.0001, res?.ontologies[0]?.score ?? 0, res?.publications[0]?.score ?? 0);
  return (
    <div className="finder">
      <form onSubmit={(e) => { e.preventDefault(); run(text); }}>
        <label htmlFor="finder-text" className="small muted">{strings.label}</label>
        <textarea id="finder-text" lang="en" value={text} onChange={(e) => setText(e.target.value)} placeholder={strings.placeholder} />
        <div className="actions" style={{ marginTop: 10 }}>
          <button className="btn" type="submit" disabled={state === 'loading'}>{state === 'loading' ? strings.loading : strings.submit}</button>
          <button className="btn ghost" type="button" onClick={() => { setText(strings.sampleText); run(strings.sampleText); }}>{strings.sample}</button>
        </div>
      </form>
      <div aria-live="polite" style={{ marginTop: 20 }}>
        {state === 'error' && <p className="notice">{strings.error}</p>}
        {state === 'short' && <p className="notice">{strings.tooShort}</p>}
        {res && state === 'idle' && (
          <>
            <p className="small muted">{strings.recognized} <span className="mono" lang="en">{res.recognized.join(', ') || '—'}</span></p>
            {!res.ontologies.length && !res.publications.length && <p className="empty">{strings.none}</p>}
            <div className="cols">
              {res.ontologies.length > 0 && (
                <div>
                  <h2>{strings.ontologies}</h2>
                  <ul className="rows" style={{ marginTop: 10 }}>
                    {res.ontologies.map((o) => (
                      <li key={o.slug}>
                        <div>
                          <h3><Link href={`/${locale}/ontologies/${o.slug}`}>{o.name}</Link><span className="prefix">{o.prefix}</span></h3>
                          <p className="small muted" style={{ margin: 0 }}>{strings.shared} <span className="mono" lang="en">{o.shared.join(', ')}</span></p>
                          {o.repository && <a className="small" href={o.repository} rel="noopener">{strings.repo}: {o.repository.replace(/^https?:\/\//, '')}</a>}
                        </div>
                        <div className="side"><div className="bar" title={o.score.toFixed(3)}><i style={{ width: `${(o.score / max) * 100}%` }} /></div><span className="mono">{o.score.toFixed(2)}</span></div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {res.publications.length > 0 && (
                <div>
                  <h2>{strings.publications}</h2>
                  <ul className="rows" style={{ marginTop: 10 }}>
                    {res.publications.map((p) => (
                      <li key={p.slug}>
                        <div>
                          <h3 lang="en"><Link href={`/${locale}/publications/${p.slug}`}>{p.title}</Link></h3>
                          <p className="small muted" style={{ margin: 0 }}>{p.year ? `${p.year} · ` : ''}{strings.shared} <span className="mono" lang="en">{p.shared.join(', ')}</span></p>
                        </div>
                        <div className="side"><div className="bar"><i style={{ width: `${(p.score / max) * 100}%` }} /></div><span className="mono">{p.score.toFixed(2)}</span></div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
