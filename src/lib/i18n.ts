import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { cache } from 'react';
import { DEFAULT_LOCALE, LOCALES, type Locale } from './locales';

type Message = string | Record<string, string>;
type Dict = Record<string, Message>;

const load = cache(async (locale: Locale): Promise<Dict> => {
  const file = path.join(process.cwd(), 'messages', `${locale}.json`);
  return JSON.parse(await readFile(file, 'utf8'));
});

export type T = (key: string, params?: Record<string, string | number>) => string;

// 선택 언어 → 영어 순서로 대체하고, 원시 메시지 키는 화면에 노출하지 않는다 (7.3절).
export async function getT(locale: Locale): Promise<T> {
  const [dict, fallback] = await Promise.all([load(locale), load(DEFAULT_LOCALE)]);
  const plural = new Intl.PluralRules(locale);
  return (key, params = {}) => {
    let msg = dict[key] ?? fallback[key];
    if (msg === undefined) return '';
    if (typeof msg !== 'string') {
      const n = Number(params.count ?? 0);
      msg = msg[n === 0 && msg.zero ? 'zero' : plural.select(n)] ?? msg.other ?? '';
    }
    return msg.replace(/\{(\w+)\}/g, (_, k) => {
      const v = params[k];
      return typeof v === 'number' ? new Intl.NumberFormat(locale).format(v) : String(v ?? '');
    });
  };
}

// 브라우저에서 코드로 라벨을 찾아 쓸 수 있게, 정해진 접두어의 메시지를 통째로 넘겨준다 (예: 분야 이름).
export async function getLabels(locale: Locale, prefixes: string[]): Promise<Record<string, string>> {
  const [dict, fallback] = await Promise.all([load(locale), load(DEFAULT_LOCALE)]);
  const out: Record<string, string> = {};
  for (const k of Object.keys(fallback)) {
    if (!prefixes.some((p) => k.startsWith(p))) continue;
    const v = dict[k] ?? fallback[k];
    if (typeof v === 'string') out[k] = v;
  }
  return out;
}

export function isLocale(v: string): v is Locale {
  return (LOCALES as readonly string[]).includes(v);
}

// BCP 47 선호 목록을 지원 locale에 대응시킨다 (7.5절). 번체 계열은 간체로 처리하지 않는다.
export function negotiate(acceptLanguage: string | null): Locale {
  const prefs = (acceptLanguage || '')
    .split(',')
    .map((p) => {
      const [tag, q] = p.trim().split(';q=');
      return { tag: tag.toLowerCase(), q: q ? Number(q) : 1 };
    })
    .filter((p) => p.tag)
    .sort((a, b) => b.q - a.q);
  for (const { tag } of prefs) {
    const [lang, ...rest] = tag.split('-');
    if (lang === 'en') return 'en';
    if (lang === 'ja') return 'ja';
    if (lang === 'ko') return 'ko';
    if (lang === 'zh') {
      const hant = rest.includes('hant') || (!rest.includes('hans') && rest.some((r) => ['tw', 'hk', 'mo'].includes(r)));
      if (!hant) return 'zh-Hans';
    }
  }
  return DEFAULT_LOCALE;
}

export function formatDate(iso: string | null | undefined, locale: Locale): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(d) + ' UTC';
}
