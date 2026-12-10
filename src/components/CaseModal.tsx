'use client';
// 사례 앱을 어두운 바탕 위의 창 하나로 띄운다. 바깥을 누르거나 Esc를 누르면 사례 목록으로 돌아간다. 안의 모양은 앱마다 다르다.
import { useCallback, useEffect, useState, type ReactNode } from 'react';

export function useHashPage<T extends string>(pages: readonly T[], onChange?: () => void): [T, (p: T) => void] {
  const [page, setPage] = useState<T>(pages[0]);
  useEffect(() => {
    const read = () => { const h = location.hash.replace(/^#\/?/, '').split('/')[0] as T; setPage(pages.includes(h) ? h : pages[0]); onChange?.(); };
    read(); addEventListener('hashchange', read);
    return () => removeEventListener('hashchange', read);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return [page, (p) => { location.hash = `/${p}`; }];
}

export default function CaseModal({ locale, label, className, children }: { locale: string; label: string; className: string; children: ReactNode }) {
  const close = useCallback(() => { location.href = `/${locale}/cases`; }, [locale]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [close]);
  useEffect(() => { const el = document.documentElement; const was = el.style.overflow; el.style.overflow = 'hidden'; return () => { el.style.overflow = was; }; }, []);
  return (
    <div className="cm-scrim" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className={`cm-win ${className}`} role="dialog" aria-modal="true" aria-label={label}>{children}</div>
    </div>
  );
}
