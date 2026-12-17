import Link from 'next/link';
import type { Metadata } from 'next';
import LabAnalyzer from '@/components/LabAnalyzer';
import { getT, isLocale } from '@/lib/i18n';
import { abs, breadcrumb, JsonLd, pageMeta, PUBLISHER } from '@/lib/site';
import { graphStrings, MakeDefinition, MakeSteps, pageContext } from '@/lib/view';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ local?: string; sample?: string; load?: string; url?: string; tab?: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/make/check', title: t('lab.title'), description: t('lab.lede') });
}

export default async function Lab({ params, searchParams }: Props) {
  const { locale, t } = await pageContext(params);
  const sp = await searchParams;
  const tab = sp.tab === 'query' || sp.tab === 'convert' || sp.tab === 'sparql' ? sp.tab : null;
  const title = sp.local === '1' ? t('toolbox.compare') : tab ? t('toolbox.' + tab) : t('lab.title');
  const note = sp.local === '1' ? t('toolbox.localNote') : tab ? t('toolbox.' + tab + 'Note') : t('lab.lede');
  // 분석 화면 문구는 브라우저에서 값을 끼워 넣으므로 자리표시자를 그대로 남겨 전달한다.
  const keep = Object.fromEntries(['count', 'total', 'term', 'bad', 'pass', 'list', 'url', 'reason', 'lines', 'chars', 'ext', 'name', 'line', 'message'].map((k) => [k, `{${k}}`]));
  const lab = ['input', 'placeholder', 'analyze', 'analyzing', 'sample', 'file', 'drop', 'privacy', 'errorParse', 'errorXml', 'errorEmpty', 'errorLarge', 'noTerms', 'result', 'ontologyIri', 'ownNs', 'titleField', 'contact', 'reuse', 'reuseNote', 'reuseNone', 'usedTerms', 'unmatched', 'alreadyUsed', 'hubError', 'comparing',
    'figNote', 'contactNote', 'tabAnalyze', 'tabQuery', 'tabConvert', 'loadedFrom', 'loadError', 'qTitle', 'qNote', 'qSubject', 'qPredicate', 'qObject', 'qAny', 'qReset', 'qBad', 'qCount', 'qLimit', 'qNone', 'qFollow', 'qAllClasses', 'qAllSub', 'qSubOf', 'qAbout', 'qDomain', 'qPointing', 'cTitle', 'cNote', 'cFormat', 'cSame', 'cCopy', 'cCopied', 'cDownload', 'cUnsupported',
    'tabSparql', 'starters', 'sampleChip', 'reasonToggle', 'reasonAdded', 'alTitle', 'alNote', 'alFind', 'alLoading', 'alNone', 'alMine', 'alCandidate', 'alRelation', 'alSkip', 'alExport', 'alExportNote', 'docExport', 'docNote', 'urlTip', 'urlError', 'urlWhy_blocked', 'urlWhy_too_large', 'urlWhy_unreachable', 'urlWhy_rate_limited', 'urlWhy_invalid_url', 'loadedUrl', 'share', 'shareCopied', 'shareTooLong', 'shareBroken', 'qaTitle', 'qaNote', 'qaPassed', 'qaOk', 'qaCount', 'qaMissing', 'qa_labels', 'qa_definitions', 'qa_domainRange', 'qa_undeclared', 'qa_isolated', 'qa_cycles', 'qa_naming', 'qa_header',  'iriTitle', 'iriNote', 'iriAllFound', 'iriSummary', 'iriMissing', 'iriNotListed', 'iriDeprecated', 'iriSuggest', 'sTitle', 'sNote', 'sExamples', 'sEx_classes', 'sEx_properties', 'sEx_ancestors', 'sEx_unlabelled', 'sRun', 'sRunning', 'sLoading', 'sShortcut', 'sRows', 'sShown', 'sTriples', 'sLimits'];
  const s: Record<string, string> = {
    ...Object.fromEntries(lab.map((k) => [k, t(`lab.${k}`, keep)])),
    local: t('toolbox.local'), localNote: t('toolbox.localNote'), localNone: t('toolbox.none'), jsonError: t('toolbox.json'),
    classes: t('stats.classes'), properties: t('stats.properties'), triples: t('stats.triples'), version: t('field.version'), license: t('field.license'),
    unregistered: t('common.unregistered'), licenseUnknown: t('resource.licenseUnknown'), none: t('common.none'),
    reading: t('detail.reading'), hubs: t('reading.hubs'), hubsNote: t('reading.hubsNote'), roots: t('reading.roots'), rootsNote: t('reading.rootsNote'), statements: t('reading.statements'), statementsNote: t('reading.statementsNote'),
    tree: t('tree.title'), treeNote: t('tree.note'), treeMore: t('tree.more', { count: '{count}' }),
    graph: t('detail.graph'), graphNote: t('graph.note'), legendSub: t('graph.legendSub'), legendProp: t('graph.legendProp'),
    ...Object.fromEntries(Object.entries(graphStrings(t)).map(([k, v]) => [`graph_${k}`, v])),
    colOntology: t('relations.resource'), caution: t('similar.caution'), simOntologies: t('similar.ontologies'), simPublications: t('similar.publications'), shared: t('similar.shared'),
  };
  return (
    <div className="wrap">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'WebApplication', name: t('lab.title'), description: t('lab.lede'), url: abs(`/${locale}/make/check`), applicationCategory: 'DeveloperApplication', operatingSystem: 'Any',
        offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' }, featureList: [t('lab.how2.body'), t('lab.how3.body'), t('lab.howMore')], publisher: PUBLISHER,
      }} />
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'FAQPage',
        mainEntity: ['formats', 'none', 'count', 'match', 'limits'].map((k) => ({ '@type': 'Question', name: t(`lab.faq.${k}.q`), acceptedAnswer: { '@type': 'Answer', text: t(`lab.faq.${k}.a`) } })),
      }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('nav.make'), `/${locale}/make`], [t('lab.title'), `/${locale}/make/check`]])} />
      <MakeSteps locale={locale} t={t} current="check" />
      <div className="page-head"><h1>{title}</h1><p>{note}</p></div>
      {!tab && sp.local !== '1' && <p className="small"><Link href={'/' + locale + '/make/check?local=1'}>{s.local}</Link></p>}
      <LabAnalyzer localOnly={sp.local === '1'} key={sp.local + ':' + sp.tab} locale={locale} s={s} autoSample={sp.sample === '1'} load={sp.load && /^[a-z0-9-]+$/.test(sp.load) ? sp.load : undefined} url={sp.url && /^https?:\/\//.test(sp.url) ? sp.url.slice(0, 2000) : undefined} initialTab={sp.tab}>
      <section className="lab-intro" aria-label={t('lab.howTitle')}>
        <div className="cells">
          {[1, 2, 3].map((n) => <div key={n}><h3>{t(`lab.how${n}.title`)}</h3><p>{t(`lab.how${n}.body`)}</p></div>)}
        </div>
        <p className="small muted" style={{ marginTop: 12, maxWidth: '86ch' }}>{t('lab.howMore')}</p>
        <details className="faq">
          <summary>{t('lab.faqTitle')}</summary>
          <dl>
            {['formats', 'none', 'count', 'match', 'limits'].map((k) => <div key={k}><dt>{t(`lab.faq.${k}.q`)}</dt><dd>{t(`lab.faq.${k}.a`)}</dd></div>)}
          </dl>
        </details>
      </section>
      </LabAnalyzer>
      <MakeDefinition locale={locale} t={t} page="check" />
    </div>
  );
}
