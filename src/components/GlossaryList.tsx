'use client';
import Link from 'next/link';
import { Fragment, useState } from 'react';

export type GEntry = { term: string; alt: string; def: string; lesson: { href: string; label: string } | null };
export type GGroup = { title: string; entries: GEntry[] };
const inline = (s: string) => s.split('`').map((part, i) => (i % 2 ? <code key={i}>{part}</code> : <Fragment key={i}>{part}</Fragment>));
const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');

export default function GlossaryList({ groups, lang, strings }: { groups: GGroup[]; lang: string; strings: { filter: string; placeholder: string; none: string; count: string } }) {
  const [q, setQ] = useState('');
  const n = norm(q);
  const shown = groups.map((g) => ({ ...g, entries: g.entries.filter((e) => !n || norm(e.term + e.alt + e.def).includes(n)) })).filter((g) => g.entries.length);
  const total = shown.reduce((a, g) => a + g.entries.length, 0);
  return (
    <>
      <div className="filters" role="search" style={{ position: 'sticky', top: 68, zIndex: 10 }}>
        <label style={{ flex: '1 1 260px' }}>{strings.filter}<input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={strings.placeholder} /></label>
        <span className="small muted" aria-live="polite" style={{ alignSelf: 'center' }}>{strings.count.replace('{count}', String(total))}</span>
      </div>
      {!n && <nav className="tags" style={{ marginBottom: 8 }}>{groups.map((g, i) => <a key={g.title} className="tag" href={`#g${i}`} lang={lang}>{g.title}</a>)}</nav>}
      {shown.length === 0 && <p className="empty">{strings.none}</p>}
      {shown.map((g) => (
        <section className="section" key={g.title} id={`g${groups.findIndex((x) => x.title === g.title)}`} style={{ paddingTop: 36 }}>
          <h2 lang={lang}>{g.title}</h2>
          <dl className="glossary" lang={lang}>
            {g.entries.map((e) => (
              <div key={e.term}>
                <dt>{e.term}{e.alt && <span className="mono">{e.alt}</span>}</dt>
                <dd>{inline(e.def)}{e.lesson && <> <Link href={e.lesson.href}>{e.lesson.label}</Link></>}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </>
  );
}
