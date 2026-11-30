'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LOCALE_COOKIE, LOCALE_NAMES, LOCALES, type Locale } from '@/lib/locales';

// 언어를 바꿔도 경로·검색어·필터·비교 대상을 그대로 유지한다 (7.5절). 국기 대신 언어 이름을 쓴다.
export default function LangSwitch({ locale, label }: { locale: Locale; label: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); ref.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const choose = (next: Locale) => {
    setOpen(false);
    if (next === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    const rest = pathname.split('/').slice(2).join('/');
    const qs = params.toString();
    router.push(`/${next}${rest ? '/' + rest : ''}${qs ? '?' + qs : ''}`);
  };
  // 위·아래 화살표로 항목 사이를 옮겨 다닌다.
  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = [...(ref.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') || [])];
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
  };
  return (
    <div className="lang" ref={ref}>
      <button type="button" className="lang-btn" aria-haspopup="menu" aria-expanded={open} aria-label={`${label}: ${LOCALE_NAMES[locale]}`} onClick={() => setOpen((v) => !v)}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.2"><circle cx="8" cy="8" r="6.3" /><path d="M1.7 8h12.6M8 1.7c2 2 2.6 4 2.6 6.3S10 12.300 8 14.3M8 1.7C6 3.700 5.4 5.700 5.4 8S6 12.300 8 14.3" /></svg>
        <span lang={locale}>{LOCALE_NAMES[locale]}</span>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 0.15s' }}><path d="M1.5 3.5L5 7l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <div className="lang-pop" role="menu" aria-label={label} onKeyDown={onListKey}>
          {LOCALES.map((l) => (
            <button key={l} type="button" role="menuitemradio" aria-checked={l === locale} lang={l} autoFocus={l === locale} onClick={() => choose(l)}>
              <span>{LOCALE_NAMES[l]}</span>
              <span className="mono">{l}</span>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" style={{ visibility: l === locale ? 'visible' : 'hidden' }}><path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
