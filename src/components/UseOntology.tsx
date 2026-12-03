'use client';

import { useState } from 'react';
import type { Snippets } from '@/lib/snippets';

// "이 온톨로지 쓰기": 평소에는 접혀 있고, 펼치면 Turtle·SPARQL·Python 시작 코드를 탭으로 보여 준다.
export default function UseOntology({ snippets, s }: { snippets: Snippets & { badge: string }; s: { title: string; note: string; copy: string; copied: string; badge: string } }) {
  const tabs = [['turtle', 'Turtle'], ['sparql', 'SPARQL'], ['python', 'Python (rdflib)'], ['badge', s.badge]] as const;
  const [on, setOn] = useState<(typeof tabs)[number][0]>('turtle');
  const [done, setDone] = useState(false);
  const copy = () => navigator.clipboard?.writeText(snippets[on]).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }, () => {});
  return (
    <details className="use-panel" id="use">
      <summary>
        <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M5.5 4L1.5 8l4 4M10.5 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        {s.title}
      </summary>
      <div className="use-body">
        <p className="small muted">{s.note}</p>
        <div className="use-bar">
          <div className="use-tabs" role="tablist" aria-label={s.title}>
            {tabs.map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={on === k} className={on === k ? 'on' : undefined} onClick={() => { setOn(k); setDone(false); }}>{label}</button>
            ))}
          </div>
          <button type="button" className="btn ghost sm" onClick={copy} aria-live="polite">{done ? s.copied : s.copy}</button>
        </div>
        <pre className="use-code" lang="en"><code>{snippets[on]}</code></pre>
      </div>
    </details>
  );
}
