'use client';
// 좁은 화면에서 탭과 사례 앱의 메뉴는 한 줄로 두고 옆으로 넘긴다(globals.css). 화면이 열리거나 사례 앱의 화면(#/…)이 바뀔 때
// 지금 화면의 항목이 보이도록 그 줄만 옆으로 민다.
// 페이지 전체는 움직이지 않는다(scrollIntoView를 쓰지 않는다).
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

// 더 넘길 것이 있는 쪽만 흐리게 하도록 표시를 단다(globals.css의 data-more).
function edges(bar: HTMLElement) {
  const l = bar.scrollLeft > 2, r = bar.scrollLeft + bar.clientWidth < bar.scrollWidth - 2;
  const v = l && r ? 'both' : l ? 'left' : r ? 'right' : '';
  if (v) bar.dataset.more = v; else delete bar.dataset.more;
}

export default function TabsIntoView() {
  const path = usePathname();
  useEffect(() => {
    let id = 0;
    const align = () => {
      cancelAnimationFrame(id);
      id = requestAnimationFrame(() => {
        for (const bar of document.querySelectorAll<HTMLElement>('.tabs, .ak nav')) {
          const cur = bar.querySelector<HTMLElement>('[aria-current="page"]');
          if (cur && bar.scrollWidth > bar.clientWidth) {
            const left = cur.getBoundingClientRect().left - bar.getBoundingClientRect().left + bar.scrollLeft;
            bar.scrollLeft = Math.max(0, left - (bar.clientWidth - cur.offsetWidth) / 2);
          }
          edges(bar);
          if (!bar.dataset.watch) { bar.dataset.watch = '1'; bar.addEventListener('scroll', () => edges(bar), { passive: true }); }
        }
      });
    };
    align();
    // 사례 앱은 처음 그린 뒤에 메뉴가 생기고, 화면을 주소의 #으로 바꾼다.
    const late = setTimeout(align, 400);
    window.addEventListener('hashchange', align);
    window.addEventListener('resize', align);
    return () => { cancelAnimationFrame(id); clearTimeout(late); window.removeEventListener('hashchange', align); window.removeEventListener('resize', align); };
  }, [path]);
  return null;
}
