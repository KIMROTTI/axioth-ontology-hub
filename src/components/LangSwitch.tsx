'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { LOCALE_COOKIE, LOCALE_NAMES, LOCALES, type Locale } from '@/lib/locales';

// 언어를 바꿔도 경로·검색어·필터·비교 대상을 그대로 유지한다 (7.5절).
export default function LangSwitch({ locale, label }: { locale: Locale; label: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  return (
    <label className="lang">
      <span className="sr">{label}</span>
      <select
        value={locale}
        onChange={(e) => {
          const next = e.target.value;
          document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
          const rest = pathname.split('/').slice(2).join('/');
          const qs = params.toString();
          router.push(`/${next}${rest ? '/' + rest : ''}${qs ? '?' + qs : ''}`);
        }}
      >
        {LOCALES.map((l) => <option key={l} value={l} lang={l}>{LOCALE_NAMES[l]}</option>)}
      </select>
    </label>
  );
}
