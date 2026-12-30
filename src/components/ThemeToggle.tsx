'use client';
// 밝은 화면과 어두운 화면을 바꾸는 버튼. 고르지 않으면 기기 설정을 따른다.
// 고른 값은 <html data-theme>에 적고 이 브라우저에 남긴다. 캔버스로 그리는 그림이 다시 그리도록 themechange 사건을 낸다.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useServerInsertedHTML } from 'next/navigation';

// 정상 진입은 첫 페인트 전에, 서버 HTML 없이 렌더링되는 404는 마운트 시에 복원한다.
export function ThemeInit() {
  const inserted = useRef(false);
  useServerInsertedHTML(() => {
    if (inserted.current) return null;
    inserted.current = true;
    return <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}" }} />;
  });
  useLayoutEffect(() => {
    if (document.documentElement.dataset.theme) return;
    try {
      const theme = localStorage.getItem('theme');
      if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
    } catch { /* 저장이 막힌 브라우저에서는 기기 설정을 따른다. */ }
  }, []);
  return null;
}

export const isDark = () => {
  const chosen = document.documentElement.dataset.theme;
  return chosen ? chosen === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
};

export default function ThemeToggle({ toDark, toLight }: { toDark: string; toLight: string }) {
  // 서버는 밝기를 모른다. 화면이 붙은 뒤에 실제 값을 읽는다.
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => {
    const read = () => setDark(isDark());
    read();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', read);
    return () => mq.removeEventListener('change', read);
  }, []);
  const flip = () => {
    const next = !isDark();
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    try { localStorage.setItem('theme', next ? 'dark' : 'light'); } catch { /* 저장이 막힌 브라우저에서는 이번 방문에만 적용된다. */ }
    setDark(next);
    window.dispatchEvent(new Event('themechange'));
  };
  const label = dark ? toLight : toDark;
  return (
    <button type="button" className="theme-btn" onClick={flip} aria-label={label} title={label}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {dark
          ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>
          : <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />}
      </svg>
    </button>
  );
}
