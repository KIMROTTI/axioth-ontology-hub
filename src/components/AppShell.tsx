'use client';
// 사례 앱의 공통 틀: 창, 사이드바 또는 위쪽 메뉴, 머리줄. 색과 배치는 앱마다 theme와 layout으로 바꾼다.
import { useEffect, useRef, type ReactNode } from 'react';
import CaseModal from './CaseModal';

const ICONS: Record<string, string> = {
  home: 'M3 9.5 10 3l7 6.5V17H12v-5H8v5H3z',
  list: 'M4 5h12M4 10h12M4 15h12',
  alert: 'M10 3 2.5 16h15zM10 8v4M10 14.2v.3',
  book: 'M4 3.5h9a3 3 0 0 1 3 3v10H7a3 3 0 0 1-3-3zM4 13.5a3 3 0 0 1 3-3h9',
  code: 'm7 6-4 4 4 4M13 6l4 4-4 4',
  search: 'M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12zM13.5 13.5 17 17',
  db: 'M4 5.5C4 4.1 6.7 3 10 3s6 1.1 6 2.5S13.3 8 10 8 4 6.9 4 5.5zM4 5.5v9C4 15.9 6.7 17 10 17s6-1.1 6-2.5v-9M4 10c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5',
  link: 'M8.5 11.5a3 3 0 0 0 4.2 0l3-3a3 3 0 0 0-4.2-4.2l-1 1M11.5 8.5a3 3 0 0 0-4.2 0l-3 3a3 3 0 0 0 4.2 4.2l1-1',
  chart: 'M3 17h14M6 14V9M10 14V5M14 14v-3',
  users: 'M7.5 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 17a5.5 5.5 0 0 1 11 0M13.5 9a2.5 2.5 0 1 0-.8-4.9M14.5 12.2A4.5 4.5 0 0 1 18 16.5',
  tree: 'M10 3v4M10 7H5v4M10 7h5v4M5 11v0M3.5 11h3v3h-3zM13.5 11h3v3h-3zM8.5 3h3',
  check: 'm4 10.5 4 4 8-9',
  doc: 'M5 3h7l4 4v10H5zM12 3v4h4M7.5 11h5M7.5 14h5',
  globe: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM3 10h14M10 3c2 2.2 2 11.800 0 14M10 3c-2 2.2-2 11.800 0 14',
  tag: 'M3 3h6.500l7.500 7.500-6.500 6.500L3 9.500zM6.500 6.500v.010',
  flask: 'M8 3h4M8.500 3v5L4 16a1 1 0 0 0 1 1.500h10A1 1 0 0 0 16 16l-4.500-8V3M6.500 12.500h7',
};
export const Icon = ({ name }: { name: string }) => <svg className="ak-ico" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name] || ICONS.list} /></svg>;

export type NavGroup = { title?: string; items: { id: string; label: string; icon: string; count?: number }[] };
export default function AppShell({ locale, theme, layout = 'side', brand, workspace, badge, nav, page, close, user = 'KM', actions, children }: {
  locale: string; theme: string; layout?: 'side' | 'top'; brand: string; workspace: string; badge: string; nav: NavGroup[]; page: string; close: string; user?: string; actions?: ReactNode; children: ReactNode;
}) {
  const items = nav.flatMap((g) => g.items);
  const title = items.find((i) => i.id === page)?.label || '';
  const Brand = () => <div className="ak-brand"><span className="ak-logo" aria-hidden="true">{brand[0]}</span><span className="ak-brand-t"><strong>{brand}</strong><span>{workspace}</span></span></div>;
  const main = useRef<HTMLDivElement>(null);
  useEffect(() => { main.current?.scrollTo(0, 0); }, [page]);
  // A selected row or the start button can disappear even without a route change.
  useEffect(() => {
    if (document.activeElement === document.body && main.current?.closest('dialog[open]')) {
      main.current.focus({ preventScroll: true });
    }
  });
  const links = (
    <>
      {nav.map((g, i) => (
        <div className="ak-group" key={i}>
          {g.title && <p className="ak-group-t">{g.title}</p>}
          {g.items.map((it) => <a key={it.id} href={`#/${it.id}`} aria-current={page === it.id ? 'page' : undefined}><Icon name={it.icon} /><span>{it.label}</span>{it.count != null && it.count > 0 && <span className="ak-count">{it.count}</span>}</a>)}
        </div>
      ))}
    </>
  );
  return (
    <CaseModal locale={locale} label={brand} className={`ak ak-${layout} ${theme}`}>
      {layout === 'side' ? (
        <aside className="ak-side"><Brand /><nav aria-label={brand}>{links}</nav><div className="ak-user"><span className="ak-avatar" aria-hidden="true">{user}</span><span className="ak-badge-demo">{badge}</span></div></aside>
      ) : (
        <header className="ak-topnav"><Brand /><nav aria-label={brand}>{links}</nav><span className="ak-badge-demo">{badge}</span><span className="ak-avatar" aria-hidden="true">{user}</span><a className="ak-close" href={`/${locale}/cases`} aria-label={close} title={close}><span aria-hidden="true">×</span></a></header>
      )}
      <div className="ak-body">
        {layout === 'side' && <header className="ak-bar"><h1>{title}</h1><div className="ak-bar-r">{actions}<a className="ak-close" href={`/${locale}/cases`} aria-label={close} title={close}><span aria-hidden="true">×</span></a></div></header>}
        <div ref={main} className="ak-main" role="region" aria-label={title} tabIndex={0}><div className="ak-page">{layout === 'top' && <div className="ak-pagehead"><h1>{title}</h1>{actions}</div>}{children}</div></div>
      </div>
    </CaseModal>
  );
}
