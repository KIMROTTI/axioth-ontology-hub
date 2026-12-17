import type { Metadata } from 'next';
import { SAMPLE_META, SAMPLE_TEXT, SAMPLES, type SampleId } from '../../../../../content/cq-samples';
import CqBuilder from '@/components/CqBuilder';
import CqSamples from '@/components/CqSamples';
import { CQ_TYPES } from '@/lib/cq';
import { getT, isLocale } from '@/lib/i18n';
import { LOCALE_NAMES, LOCALES } from '@/lib/locales';
import { breadcrumb, JsonLd, pageMeta } from '@/lib/site';
import { MakeDefinition, pageContext } from '@/lib/view';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/make/questions', title: t('cq.title'), description: t('cq.lede') });
}

// 검토지와 내보내는 파일에 들어가는 문구. 질문 언어를 화면 언어와 다르게 고를 수 있으므로 네 언어 모두 넘긴다.
const SHEET_KEYS = ['purpose', 'caution', 'tierHead', 'tier_common', 'tier_some', 'tier_none', 'colNo', 'colQuestion', 'colType', 'colEvidence', 'colTogether', 'colPriority', 'colVerdict', 'colImportance', 'colRewrite',
  'pr_must', 'pr_should', 'pr_could', 'colRole', 'colLayer', 'role_scoping', 'role_validating', 'layer_abox', 'layer_tbox', 'layer_axiom',
  'designTitle', 'designNote', 'dg_foundational', 'dg_metaproperty', 'dg_relationship', 'dg_constraint',
  'dq_occurrent', 'dq_rigid', 'dq_disjoint', 'dq_valueKind', 'dq_domainRange', 'dq_symmetry', 'dq_transitive', 'dq_functional', 'dq_arity',
  'ans_yes', 'ans_no', 'ans_unsure', 'ans_always', 'ans_never', 'ans_sometimes', 'ans_thing', 'ans_value', 'sheetTitle', 'sheetBasis', 'sheetHow', 'sheetHowBody', 'sheetMissing', 'sheetSources', 'ask1', 'ask2', 'ask3', 'ask4', 'ask5',
  'issuesTitle', 'sheetPanel', 'voiceFrom', 'voiceSupport', 'voiceObject', 'voiceModerator'];
const KEYS = ['toFlow', 'toFlowNote', 'language', 'purpose', 'purposePlaceholder', 'count', 'finding', 'change', 'changed', 'regenerateWith', 'reset', 'privacy', 'planTitle', 'planNote', 'keywords', 'open', 'add', 'addPlaceholder',
  'groundTitle', 'groundNote', 'groundClasses', 'groundProperties', 'genericNote', 'generate', 'generating', 'regenerate', 'regenerateNote', 'resultTitle', 'sortEvidence', 'caution',
  'tier_common', 'tier_some', 'tier_none', 'tier_common_note', 'tier_some_note', 'tier_none_note', 'keep', 'editHint', 'conceptsLabel', 'together', 'inStandard', 'reused', 'kept', 'colQuestion', 'colPriority', 'pr_none', 'pr_must', 'pr_should', 'pr_could',
  'more', 'moreType', 'moreAny', 'moreNote', 'mineTitle', 'mineNote', 'minePlaceholder', 'mineRead', 'mineEmpty', 'mineError', 'mineLack', 'mineHave',
  'testsMake', 'testsMaking', 'testsRun', 'testsRunning', 'shaclRun', 'vocabDraft', 'vocabSkeleton', 'testsNote', 'testsSummary', 'res_pass', 'res_fail', 'res_error', 'res_none', 'testEdit', 'rowsMore',
  'shaclConforms', 'shaclViolations', 'shaclNone', 'shaclApplied', 'shaclUnmatched', 'shaclNoneApplied', 'exportShacl', 'exportTests', 'err_no_questions', 'err_no_vocabulary',
  'roleCount', 'roleNote', 'role_scoping', 'role_validating', 'layer_abox', 'layer_tbox', 'layer_axiom', 'layer_abox_note', 'layer_tbox_note', 'layer_axiom_note',
  'designTitle', 'designCount', 'designNote', 'clear', 'dg_foundational_note', 'dg_metaproperty_note', 'dg_relationship_note', 'dg_constraint_note',
  'exportTitle', 'dockExport', 'reasonToggle', 'reasonAdded', 'rankTitle', 'rankMeta', 'rankNote', 'rankCombo', 'rankOntology', 'rankFull', 'rankSome', 'rankConcepts', 'exportCi', 'exportCiNote', 'exportPrint', 'exportTurtle', 'exportRecord', 'exportNote', 'askNote',
  'err_not_configured', 'err_rate_limited', 'err_upstream_limit', 'err_upstream_error', 'err_bad_output', 'err_purpose_too_short', 'err_no_sources', 'err_forbidden', 'err_expired', 'err_too_large', 'err_purpose_too_long', 'err_purpose_invalid', 'err_paused', 'err_busy', 'err_daily_limit', 'err_site_limit', 'err_invalid_body',
  'panelToggle', 'panelToggleNote', 'panelPropose', 'panelProposing', 'panelTitle', 'panelNote', 'panelRole', 'panelConcerns', 'panelRemove', 'panelAdd', 'panelRepropose', 'panelStart', 'panelDrafting', 'panelDiscussing', 'panelCost',
  'dg_class', 'dg_class_note', 'dc_occurrent', 'dc_occurrent_hint', 'dc_rigid', 'dc_rigid_hint',
  'voiceFrom', 'voiceSupport', 'voiceObject', 'voiceModerator', 'discussionTitle', 'discussionNote', 'issuesNote', 'draftsTitle', 'err_panel_invalid', 'optional', 'moreFormats', 'toBoard', 'toBoardNote', 'exportQuestions', 'exportDraft', 'draftNote', 'draftTooLarge', 'lint_longQuestion', 'lint_twoQuestions', 'lint_vagueTerm', 'lint_notCheckable', 'lint_nearDuplicate'];

// 세 단계를 한눈에: 목적 문장 → 질문마다 근거 수 → 고른 질문을 검토지로. 홈 화면 그림과 같은 선과 색.
function HowArt({ n }: { n: number }) {
  const line = 'var(--border-2)', fg = 'var(--fg)', accent = 'var(--accent)', bg = 'var(--bg)';
  if (n === 1)
    return (
      <svg className="cell-art" viewBox="0 0 240 120" aria-hidden="true">
        <rect x="8" y="8" width="160" height="104" rx="8" fill={bg} stroke={fg} strokeWidth="1.5" />
        {[0, 1, 2, 3].map((i) => <rect key={i} x="22" y={26 + i * 18} width={[128, 112, 132, 70][i]} height="8" rx="4" fill={i === 3 ? fg : line} />)}
        <path d="M96 92l3-12 46-46 9 9-46 46z" fill={bg} stroke={fg} strokeWidth="1.5" />
        <path d="M188 60h22m-6-5l6 5-6 5" stroke={fg} strokeWidth="1.5" fill="none" />
        {[[222, 34], [222, 60], [222, 86]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" fill={i === 1 ? accent : bg} stroke={i === 1 ? accent : fg} strokeWidth="1.5" />)}
        <path d="M222 41v12M222 67v12" stroke={line} strokeWidth="1.5" />
      </svg>
    );
  if (n === 2)
    return (
      <svg className="cell-art" viewBox="0 0 240 120" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(8 ${8 + i * 38})`}>
            <rect x="0" y="0" width="224" height="30" rx="6" fill={bg} stroke={line} strokeWidth="1.5" />
            <rect x="10" y="7" width={[112, 96, 124][i]} height="7" rx="3.5" fill={fg} />
            {/* 그 개념을 정의한 온톨로지 수를 막대로 */}
            {Array.from({ length: [7, 3, 0][i] }, (_, k) => <rect key={k} x={10 + k * 9} y="19" width="6" height="5" rx="1.5" fill={i === 0 ? accent : line} />)}
            {i === 2 && <rect x="10" y="19" width="40" height="5" rx="2.5" fill="none" stroke={line} strokeDasharray="3 2" />}
            <rect x="164" y="8" width="50" height="14" rx="7" fill={i === 0 ? 'var(--accent-soft)' : 'none'} stroke={i === 0 ? accent : line} strokeWidth="1.5" strokeDasharray={i === 2 ? '3 2' : undefined} />
          </g>
        ))}
      </svg>
    );
  return (
    <svg className="cell-art" viewBox="0 0 240 120" aria-hidden="true">
      <rect x="8" y="8" width="132" height="104" rx="8" fill={bg} stroke={fg} strokeWidth="1.5" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(20 ${22 + i * 22})`}>
          <rect x="0" y="0" width="12" height="12" rx="3" fill={i === 2 ? 'none' : fg} stroke={fg} strokeWidth="1.5" />
          {i !== 2 && <path d="M3 6.5l2.2 2.2 4-4.4" stroke={bg} strokeWidth="1.6" fill="none" />}
          <rect x="20" y="2" width={[84, 70, 90, 60][i]} height="8" rx="4" fill={i === 2 ? line : fg} />
        </g>
      ))}
      <path d="M150 60h22m-6-5l6 5-6 5" stroke={fg} strokeWidth="1.5" fill="none" />
      <circle cx="206" cy="44" r="12" fill="none" stroke={accent} strokeWidth="1.5" />
      <path d="M182 92c0-14 10-24 24-24s24 10 24 24" fill="none" stroke={accent} strokeWidth="1.5" />
    </svg>
  );
}

export default async function Questions({ params }: Props) {
  const { locale, t } = await pageContext(params);
  // 화면에서 값을 끼워 넣는 문구는 자리표시자를 그대로 넘긴다.
  const keep = Object.fromEntries(['count', 'total', 'read', 'model', 'date', 'have', 'pass', 'applied', 'scoping', 'validating', 'a', 'b', 'd', 'r', 'detail'].map((k) => [k, `{${k}}`]));
  const s = Object.fromEntries(KEYS.map((k) => [k, t(`cq.${k}`, keep)]));
  const types = Object.fromEntries(CQ_TYPES.map((k) => [k, t(`cq.type.${k}`)]));
  const sheets = Object.fromEntries(await Promise.all(LOCALES.map(async (l) => {
    const tl = await getT(l);
    return [l, { name: LOCALE_NAMES[l], s: Object.fromEntries(SHEET_KEYS.map((k) => [k, tl(`cq.${k}`, keep)])), types: Object.fromEntries(CQ_TYPES.map((k) => [k, tl(`cq.type.${k}`)])) }] as const;
  })));
  return (
    <div className="wrap tool-page tp-questions">
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('nav.make'), `/${locale}/make`], [t('cq.title'), `/${locale}/make/questions`]])} />
      <div className="page-head">
        <h1>{t('cq.title')}</h1><p>{t('toolbox.goal')}</p>
      </div>
      <CqBuilder
        locale={locale} s={s} types={types} sheets={sheets}
        starters={{ label: SAMPLE_TEXT[locale].starters, title: SAMPLE_TEXT[locale].tryTitle, items: Object.values(SAMPLES).map((v) => ({ title: v[locale].title, purpose: v[locale].purpose })) }}
      >
        <details className="tool-info">
          <summary>{t('toolbox.results')}</summary>
          <CqSamples
            locale={locale}
            samples={Object.fromEntries(Object.entries(SAMPLES).map(([id, v]) => [id, v[locale]])) as Record<SampleId, (typeof SAMPLES)[SampleId][typeof locale]>}
            text={{ ...SAMPLE_TEXT[locale], note: SAMPLE_TEXT[locale].note.replace('{date}', SAMPLE_META.date).replace('{model}', SAMPLE_META.model) }}
            types={types}
            tiers={{ common: t('cq.tier_common'), some: t('cq.tier_some'), none: t('cq.tier_none') }}
          />
        </details>
      </CqBuilder>
      <MakeDefinition locale={locale} t={t} page="questions" next="board">
        <section className="cq-how" aria-labelledby="cq-how-h">
          <h2 className="sr-only" id="cq-how-h">{t('lab.howTitle')}</h2>
          <div className="cells">
            {[1, 2, 3].map((n) => <div key={n}><HowArt n={n} /><h3>{t(`cq.how${n}.title`)}</h3><p>{t(`cq.how${n}.body`)}</p></div>)}
          </div>
        </section>
      </MakeDefinition>
    </div>
  );
}
