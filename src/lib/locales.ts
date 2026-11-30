// locale 추가는 이 목록과 messages/{locale}.json 추가로 끝난다. 화면별 조건문으로 언어를 분기하지 않는다.
export const LOCALES = ['en', 'zh-Hans', 'ja', 'ko'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', 'zh-Hans': '简体中文', ja: '日本語', ko: '한국어' };
export const LOCALE_COOKIE = 'oh_locale';
