'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

// exact: 그 주소일 때만 켜진다(예: /cases 는 /cases/medication-safety 에서 켜지지 않는다).
type Item = { href: string; label: string; note?: string; exact?: boolean };

// 헤더의 묶음 메뉴(온톨로지, 배우기). 버튼으로 열고, 바깥 클릭·Esc·페이지 이동 시 닫힌다.
export default function NavMenu({ label, items, children }: { label: string; items: Item[]; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const active = items.some((i) => pathname === i.href || (!i.exact && pathname.startsWith(`${i.href}/`)));
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); ref.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return (
    <div className="menu" ref={ref} onBlur={(e) => {
      if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
    }}>
      <button type="button" className={active ? 'on' : undefined} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {label}
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" style={{ transform: open ? 'rotate(180deg)' : undefined }}><path d="M1.5 3.5L5 7l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <div className={children ? 'menu-pop tool-pop' : 'menu-pop'} onClick={e => {
          if (e.target instanceof Element && e.target.closest('a')) setOpen(false);
        }}>
          {children}
          {items.map((i) => (
            <Link key={i.href} href={i.href} aria-current={pathname === i.href ? 'page' : undefined}>
              <b>{i.label}</b>
              {i.note && <span>{i.note}</span>}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
