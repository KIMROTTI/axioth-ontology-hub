import type { Metadata } from 'next';
import FlowWorkbench from '@/components/FlowWorkbench';
import { getT, isLocale } from '@/lib/i18n';
import { abs, breadcrumb, JsonLd, pageMeta, PUBLISHER, WORKSPACE_URL } from '@/lib/site';
import { MakeDefinition, MakeSteps, pageContext } from '@/lib/view';
import { TEXT } from '../../../../../content/flow';

// 한 흐름으로 만들기: 질문에서 시작하기 → 질문 점검 → 의미계층 제작하기 → 질문 질의하기 (ADR 0020).
// 화면 문구는 content/flow.ts에 있다. 일본어·중국어 화면은 영어 문구를 쓴다.
type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/make/flow', title: t('fw.title'), description: t('fw.lede') });
}

export default async function Flow({ params }: Props) {
  const { locale, t } = await pageContext(params);
  const lang = locale === 'ko' ? 'ko' : 'en';
  return (
    <div className="wrap">
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebApplication', name: t('fw.title'), description: t('fw.lede'), url: abs(`/${locale}/make/flow`), applicationCategory: 'DeveloperApplication', operatingSystem: 'Any', isAccessibleForFree: true, publisher: PUBLISHER }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('nav.make'), `/${locale}/make`], [t('fw.title'), `/${locale}/make/flow`]])} />
      <MakeSteps locale={locale} t={t} current="flow" />
      <div className="page-head">
        <h1>{t('fw.title')}</h1>
        <p>{t('fw.lede')}</p>
      </div>
      <FlowWorkbench destination={new URL(WORKSPACE_URL).origin}
        labels={{ handoff: t('toolbox.handoff'), wait: t('toolbox.wait'), failed: t('toolbox.failed') }} t={TEXT[lang]} lang={lang} locale={locale} />
      <MakeDefinition locale={locale} t={t} page="flow" next="board" />
    </div>
  );
}
