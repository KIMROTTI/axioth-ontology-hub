'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

const KEY = 'oh_compare';
const read = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
const write = (ids: string[]) => { localStorage.setItem(KEY, JSON.stringify(ids)); window.dispatchEvent(new Event('oh-compare')); };
function useIds() {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    const sync = () => setIds(read());
    sync();
    window.addEventListener('oh-compare', sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener('oh-compare', sync); window.removeEventListener('storage', sync); };
  }, []);
  return ids;
}

export function CompareToggle({ slug, add, remove, full }: { slug: string; add: string; remove: string; full: string }) {
  const ids = useIds();
  const on = ids.includes(slug);
  const blocked = !on && ids.length >= 4;
  return (
    <button type="button" className="btn ghost sm" aria-pressed={on} disabled={blocked} title={blocked ? full : undefined}
      onClick={() => write(on ? ids.filter((i) => i !== slug) : [...ids, slug])}>
      {on ? remove : add}
    </button>
  );
}

export function CompareTray({ locale, text, go, clear, needTwo }: { locale: string; text: string; go: string; clear: string; needTwo: string }) {
  const ids = useIds();
  if (!ids.length) return null;
  return (
    <div className="tray" role="region" aria-label={go}>
      <span>{text.replace('{count}', String(ids.length))} <span className="mono">{ids.join(', ')}</span></span>
      {ids.length >= 2 ? <Link className="btn alt sm" href={`/${locale}/compare?ids=${ids.join(',')}`}>{go}</Link> : <span>{needTwo}</span>}
      <button type="button" onClick={() => write([])}>{clear}</button>
    </div>
  );
}
