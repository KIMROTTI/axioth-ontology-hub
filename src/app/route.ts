import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { isLocale, negotiate } from '@/lib/i18n';
import { LOCALE_COOKIE } from '@/lib/locales';

// locale 없는 진입: 저장된 선택 → 브라우저 언어 → 영어 (7.5절).
export async function GET(request: Request) {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = saved && isLocale(saved) ? saved : negotiate((await headers()).get('accept-language'));
  return NextResponse.redirect(new URL(`/${locale}`, request.url), 307);
}
