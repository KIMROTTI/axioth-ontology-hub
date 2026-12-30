'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/lib/locales';

const messages: Record<Locale, [string, string, string]> = {
  en: ['Page not found', 'Browse ontologies', 'Home'],
  ko: ['페이지를 찾을 수 없습니다', '온톨로지 탐색', '홈'],
  ja: ['ページが見つかりません', 'オントロジーを探す', 'ホーム'],
  'zh-Hans': ['找不到页面', '浏览本体', '首页'],
};

export default function NotFound() {
  const segment = usePathname().split('/')[1];
  const locale = LOCALES.find((value) => value === segment) ?? DEFAULT_LOCALE;
  const [title, browse, home] = messages[locale];
  return (
    <div className="wrap">
      <div className="page-head">
        <span className="mono muted">404</span>
        <h1>{title}</h1>
      </div>
      <div className="actions">
        <Link href={`/${locale}/ontologies`} className="btn">{browse}</Link>
        <Link href={`/${locale}`} className="btn ghost">{home}</Link>
      </div>
    </div>
  );
}
