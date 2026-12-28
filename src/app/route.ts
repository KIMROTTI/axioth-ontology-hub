import { cookies, headers } from 'next/headers';
import { isLocale, negotiate } from '@/lib/i18n';
import { LOCALE_COOKIE } from '@/lib/locales';

// locale 없는 진입: 저장된 선택 → 브라우저 언어 → 영어 (7.5절).
export async function GET() {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = saved && isLocale(saved) ? saved : negotiate((await headers()).get('accept-language'));
  // 상대 주소로 보낸다. request.url은 127.0.0.1을 localhost로 바꿔 놓아, 로컬에서 Workspace가 허용하는 출처를 벗어난다.
  return new Response(null, { status: 307, headers: { Location: `/${locale}` } });
}
