import type { Metadata } from 'next';
import CqBuilder from '@/components/CqBuilder';
import { CQ_TYPES } from '@/lib/cq';
import { getT, isLocale } from '@/lib/i18n';
import { LOCALE_NAMES, LOCALES } from '@/lib/locales';
import { breadcrumb, JsonLd, pageMeta } from '@/lib/site';
import { pageContext } from '@/lib/view';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/questions', title: t('cq.title'), description: t('cq.lede') });
}

// 검토지와 내보내는 파일에 들어가는 문구. 질문 언어를 화면 언어와 다르게 고를 수 있으므로 네 언어 모두 넘긴다.
const SHEET_KEYS = ['purpose', 'caution', 'tierHead', 'tier_common', 'tier_some', 'tier_none', 'colNo', 'colQuestion', 'colType', 'colEvidence', 'colTogether', 'colPriority', 'colVerdict', 'colImportance', 'colRewrite',
  'pr_must', 'pr_should', 'pr_could', 'colRole', 'colLayer', 'role_scoping', 'role_validating', 'layer_abox', 'layer_tbox', 'layer_axiom',
  'designTitle', 'designNote', 'dg_foundational', 'dg_metaproperty', 'dg_relationship', 'dg_constraint',
  'dq_occurrent', 'dq_rigid', 'dq_disjoint', 'dq_valueKind', 'dq_domainRange', 'dq_symmetry', 'dq_transitive', 'dq_functional', 'dq_arity',
  'ans_yes', 'ans_no', 'ans_unsure', 'ans_always', 'ans_never', 'ans_sometimes', 'ans_thing', 'ans_value', 'sheetTitle', 'sheetBasis', 'sheetHow', 'sheetHowBody', 'sheetMissing', 'sheetSources', 'ask1', 'ask2', 'ask3', 'ask4', 'ask5'];
const KEYS = ['language', 'purpose', 'purposePlaceholder', 'count', 'finding', 'change', 'changed', 'regenerateWith', 'reset', 'privacy', 'planTitle', 'planNote', 'keywords', 'open', 'add', 'addPlaceholder',
  'groundTitle', 'groundNote', 'groundClasses', 'groundProperties', 'genericNote', 'generate', 'generating', 'regenerate', 'regenerateNote', 'resultTitle', 'sortEvidence', 'caution',
  'tier_common', 'tier_some', 'tier_none', 'tier_common_note', 'tier_some_note', 'tier_none_note', 'keep', 'editHint', 'conceptsLabel', 'together', 'inStandard', 'reused', 'kept', 'colQuestion', 'colPriority', 'pr_none', 'pr_must', 'pr_should', 'pr_could',
  'more', 'moreType', 'moreAny', 'moreNote', 'mineTitle', 'mineNote', 'minePlaceholder', 'mineRead', 'mineEmpty', 'mineError', 'mineLack', 'mineHave',
  'testsMake', 'testsMaking', 'testsRun', 'testsRunning', 'shaclRun', 'vocabDraft', 'vocabSkeleton', 'testsNote', 'testsSummary', 'res_pass', 'res_fail', 'res_error', 'res_none', 'testEdit', 'rowsMore',
  'shaclConforms', 'shaclViolations', 'shaclNone', 'shaclApplied', 'shaclUnmatched', 'shaclNoneApplied', 'exportShacl', 'exportTests', 'err_no_questions', 'err_no_vocabulary',
  'roleCount', 'roleNote', 'role_scoping', 'role_validating', 'layer_abox', 'layer_tbox', 'layer_axiom', 'layer_abox_note', 'layer_tbox_note', 'layer_axiom_note',
  'designTitle', 'designCount', 'designNote', 'clear', 'dg_foundational_note', 'dg_metaproperty_note', 'dg_relationship_note', 'dg_constraint_note',
  'exportPrint', 'exportTurtle', 'exportRecord', 'exportNote', 'askNote',
  'err_not_configured', 'err_rate_limited', 'err_upstream_limit', 'err_upstream_error', 'err_bad_output', 'err_purpose_too_short', 'err_no_sources', 'err_forbidden', 'err_expired', 'err_too_large', 'err_purpose_too_long', 'err_purpose_invalid', 'err_paused', 'err_busy', 'err_daily_limit', 'err_site_limit', 'err_invalid_body'];

export default async function Questions({ params }: Props) {
  const { locale, t } = await pageContext(params);
  // 화면에서 값을 끼워 넣는 문구는 자리표시자를 그대로 넘긴다.
  const keep = Object.fromEntries(['count', 'total', 'read', 'model', 'date', 'have', 'pass', 'applied', 'scoping', 'validating', 'a', 'b', 'd', 'r'].map((k) => [k, `{${k}}`]));
  const s = Object.fromEntries(KEYS.map((k) => [k, t(`cq.${k}`, keep)]));
  const types = Object.fromEntries(CQ_TYPES.map((k) => [k, t(`cq.type.${k}`)]));
  const sheets = Object.fromEntries(await Promise.all(LOCALES.map(async (l) => {
    const tl = await getT(l);
    return [l, { name: LOCALE_NAMES[l], s: Object.fromEntries(SHEET_KEYS.map((k) => [k, tl(`cq.${k}`, keep)])), types: Object.fromEntries(CQ_TYPES.map((k) => [k, tl(`cq.type.${k}`)])) }] as const;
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
      <CqBuilder locale={locale} s={s} types={types} sheets={sheets} />
    </div>
  );
}
