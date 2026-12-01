import type { Metadata } from 'next';
import CqBuilder from '@/components/CqBuilder';
import { isFlagged } from '@/lib/catalog';
import { CQ_TYPES } from '@/lib/cq';
import { getT, isLocale } from '@/lib/i18n';
import { LOCALE_NAMES, LOCALES } from '@/lib/locales';
import { breadcrumb, JsonLd, pageMeta } from '@/lib/site';
import { domainLabel, pageContext } from '@/lib/view';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/questions', title: t('cq.title'), description: t('cq.lede') });
}

// 검토지와 CSV에 들어가는 문구. 질문 언어를 화면 언어와 다르게 고를 수 있으므로 네 언어 모두 넘긴다.
const SHEET_KEYS = ['purpose', 'caution', 'tierHead', 'tier_common', 'tier_some', 'tier_none', 'colNo', 'colQuestion', 'colType', 'colEvidence', 'colTogether', 'colVerdict', 'colImportance', 'colRewrite', 'sheetTitle', 'sheetBasis', 'sheetHow', 'sheetHowBody', 'sheetMissing', 'ask1', 'ask2', 'ask3', 'ask4', 'ask5'];
const KEYS = ['language', 'field', 'purpose', 'purposePlaceholder', 'count', 'generate', 'generating', 'privacy', 'groundTitle', 'groundLoading', 'groundNote', 'groundClasses', 'groundProperties', 'resultTitle', 'sortEvidence', 'caution',
  'tierHead', 'tier_common', 'tier_some', 'tier_none', 'tier_common_note', 'tier_some_note', 'tier_none_note', 'keep', 'together', 'kept', 'exportSheet', 'exportCsv',
  'colNo', 'colQuestion', 'colType', 'colEvidence', 'colTogether', 'colVerdict', 'colImportance', 'colRewrite', 'sheetTitle', 'sheetBasis', 'sheetHow', 'sheetHowBody', 'sheetMissing', 'askNote', 'ask1', 'ask2', 'ask3', 'ask4', 'ask5',
  'err_not_configured', 'err_rate_limited', 'err_upstream_limit', 'err_upstream_error', 'err_bad_output', 'err_purpose_too_short'];

export default async function Questions({ params }: Props) {
  const { locale, t, cat } = await pageContext(params);
  // 화면에서 값을 끼워 넣는 문구는 자리표시자를 그대로 넘긴다.
  const keep = Object.fromEntries(['count', 'total', 'read', 'field', 'model', 'date'].map((k) => [k, `{${k}}`]));
  const s = Object.fromEntries(KEYS.map((k) => [k, t(`cq.${k}`, keep)]));
  const byDomain = new Map<string, number>();
  for (const r of cat.resources) if (r.check.status === 'parsed' && !isFlagged(r) && r.domain !== 'unclassified') byDomain.set(r.domain, (byDomain.get(r.domain) || 0) + 1);
  const fields = [...byDomain].sort((a, b) => b[1] - a[1]).map(([code, count]) => ({ code, label: domainLabel(t, code), count }));
  const types = Object.fromEntries(CQ_TYPES.map((k) => [k, t(`cq.type.${k}`)]));
  const sheets = Object.fromEntries(await Promise.all(LOCALES.map(async (l) => {
    const tl = await getT(l);
    return [l, { name: LOCALE_NAMES[l], s: Object.fromEntries(SHEET_KEYS.map((k) => [k, tl(`cq.${k}`, keep)])), types: Object.fromEntries(CQ_TYPES.map((k) => [k, tl(`cq.type.${k}`)])), field: Object.fromEntries(fields.map((f) => [f.code, domainLabel(tl, f.code)])) }] as const;
  })));
  return (
    <div className="wrap">
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('cq.title'), `/${locale}/questions`]])} />
      <div className="page-head">
        <h1>{t('cq.title')}</h1>
        <p>{t('cq.lede')}</p>
      </div>
      <section aria-label={t('lab.howTitle')} style={{ marginTop: 20 }}>
        <div className="cells">
          {[1, 2, 3].map((n) => <div key={n}><h3>{t(`cq.how${n}.title`)}</h3><p>{t(`cq.how${n}.body`)}</p></div>)}
        </div>
      </section>
      <CqBuilder locale={locale} s={s} fields={fields} types={types} sheets={sheets} />
    </div>
  );
}
