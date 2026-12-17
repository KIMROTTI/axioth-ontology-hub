'use client';
// 글 화면의 탭 블록(content/pages.ts의 { tabs }). 클라이언트별 설정처럼 같은 자리에 갈아 끼울 내용을 탭으로 보여 준다.
// 모든 패널을 서버에서 그려 두고(검색·인쇄에 남는다) 보이는 것만 바꾼다.
// 주소의 #id가 탭 id와 같으면 그 탭을 열고, 고른 탭은 같은 group끼리 기억한다.
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

export default function CodeTabs({ group, tabs, children, selectorLabel }: { selectorLabel?: string; group: string; tabs: { id: string; label: string }[]; children: ReactNode[] }) {
  const [on, setOn] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const key = `tabs:${group}`;

  useEffect(() => {
    const pick = () => {
      const fromHash = tabs.findIndex((t) => `#${t.id}` === window.location.hash);
      if (fromHash >= 0) { setOn(fromHash); return true; }
      return false;
    };
    if (!pick()) {
      const saved = tabs.findIndex((t) => t.id === localStorage.getItem(key));
      if (saved >= 0) setOn(saved);
    }
    window.addEventListener('hashchange', pick);
    return () => window.removeEventListener('hashchange', pick);
  }, [key, tabs]);

  const choose = (i: number, focus = false) => {
    setOn(i);
    try { localStorage.setItem(key, tabs[i].id); } catch {}
    if (focus) refs.current[i]?.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    const n = tabs.length;
    if (e.key === 'ArrowRight') choose((on + 1) % n, true);
    else if (e.key === 'ArrowLeft') choose((on - 1 + n) % n, true);
    else if (e.key === 'Home') choose(0, true);
    else if (e.key === 'End') choose(n - 1, true);
    else return;
    e.preventDefault();
  };

  return (
    <div className="code-tabs">
      {selectorLabel ? (
        <label className="tool-selector">{selectorLabel}
          <select value={on} onChange={event => choose(Number(event.target.value))}>
            {tabs.map((tab, i) => <option key={tab.id} value={i}>{tab.label}</option>)}
          </select>
        </label>
      ) : <div role="tablist" className="code-tabs-bar" onKeyDown={onKey}>
        {tabs.map((t, i) => (
          <button key={t.id} id={t.id} ref={(el) => { refs.current[i] = el; }} role="tab" type="button"
            aria-selected={i === on} aria-controls={`${t.id}-panel`} tabIndex={i === on ? 0 : -1} onClick={() => choose(i)}>
            {t.label}
          </button>
        ))}
      </div>}
      {children.map((c, i) => (
        <div key={tabs[i].id} id={`${tabs[i].id}-panel`} role={selectorLabel ? 'region' : 'tabpanel'} aria-label={selectorLabel ? tabs[i].label : undefined} aria-labelledby={selectorLabel ? undefined : tabs[i].id} hidden={i !== on} className="code-tabs-panel">
          {c}
        </div>
      ))}
    </div>
  );
}
