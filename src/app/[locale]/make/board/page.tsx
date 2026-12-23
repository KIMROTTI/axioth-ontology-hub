import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import type { Metadata } from 'next';
import QuestionBoard from '@/components/QuestionBoard';
import { getT, isLocale } from '@/lib/i18n';
import { abs, breadcrumb, JsonLd, pageMeta, PUBLISHER, REPO_URL } from '@/lib/site';
import { MakeDefinition, pageContext } from '@/lib/view';
import en from '../../../../../messages/en.json';
import { analyze } from '@axioth/core/cq/analyze.mjs';
import { boardData } from '@axioth/core/cq/board-html.mjs';
import { loadData, loadOntology, loadShapes } from '@axioth/core/cq/ontology.mjs';
import { termsInSparql } from '@axioth/core/cq/sparql-terms.mjs';

// 질문 보드: 역량 질문으로 온톨로지의 범위와 진척을 본다. 계산은 명령줄 도구(packages/axioth)와 같은 코드(@axioth/core)다.
// 계산한 데이터를 화면에 넘기고, 화면이 같은 그리기 코드로 페이지 안에 그린다.
// 예시 보드는 그 도구의 테스트 예제(도서관)로 만든다. 사용자의 파일은 브라우저에서만 읽는다(src/components/QuestionBoard.tsx).
type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/make/board', title: t('qb.title'), description: t('qb.lede') });
}

// 화면 문구. 브라우저에서 값을 끼워 넣으므로 자리표시자를 그대로 남겨 전달한다.
const KEYS = Object.keys(en).filter((k) => k.startsWith('qb.')).map((k) => k.slice(3));
const KEEP = { n: '{n}', detail: '{detail}' };

// 예제(도서관)는 명령줄 도구의 테스트 자료이고, 보드의 스타일과 스크립트는 @axioth/core에 있다.
const TOOL = path.join(process.cwd(), 'packages/axioth');
const CORE = path.join(process.cwd(), 'packages/core');
const read = (file: string) => readFile(path.join(TOOL, file), 'utf8');
const readCore = (file: string) => readFile(path.join(CORE, file), 'utf8');

// 도서관 예제로 예시 보드의 데이터를 만든다. 질문 문장은 한국어 화면에는 한국어로, 그 밖에는 영어로 보여 준다.
async function exampleBoard(lang: 'ko' | 'en') {
  const dir = 'test/fixtures/library';
  const names = (await readdir(path.join(TOOL, dir, 'queries'))).filter((n) => n.endsWith('.rq') && n !== 'extra.rq');
  const queries = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await read(`${dir}/queries/${n}`)] as const)));
  const file = async (name: string) => [{ name, text: await read(`${dir}/${name}`) }];
  const data = loadData(await file('sample-data.ttl'));
  const result = analyze({
    lang,
    questions: JSON.parse(await read(`${dir}/${lang === 'ko' ? 'questions.json' : 'questions.en.json'}`)), queries,
    ontology: loadOntology(await file('library.ttl')), shapes: loadShapes(await file('shapes.ttl'), termsInSparql), data: data.iris, dataRelations: data.relations,
  } as Parameters<typeof analyze>[0]);
  return boardData(result, { lang, queries, title: lang === 'ko' ? '도서관 예시' : 'Library example' });
}

export default async function Board({ params }: Props) {
  const { locale, t } = await pageContext(params);
  const lang = locale === 'ko' ? 'ko' : 'en';
  const s = Object.fromEntries(KEYS.map((k) => [k, t(`qb.${k}`, KEEP)]));
  // 스타일은 페이지 안에 그릴 때 쓰고, 색·글꼴 값과 스크립트의 글은 내려받는 파일을 만들 때 쓴다.
  const [css, tokens, client] = await Promise.all([readCore('src/cq/board.css'), readCore('src/cq/board-tokens.css'), readCore('src/cq/board-client.js')]);
  const example = await exampleBoard(lang);
  const tool = `${REPO_URL}/tree/main/packages/axioth`;
  return (
    <div className="wrap tool-page tp-board">
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebApplication', name: t('qb.title'), description: t('qb.lede'), url: abs(`/${locale}/make/board`), applicationCategory: 'DeveloperApplication', operatingSystem: 'Any', isAccessibleForFree: true, publisher: PUBLISHER }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('nav.make'), `/${locale}/make`], [t('qb.title'), `/${locale}/make/board`]])} />
      <div className="page-head">
        <h1>{t('qb.title')}</h1>
      </div>
      <QuestionBoard s={s} lang={lang} locale={locale} css={css} tokens={tokens} client={client} example={example} />
      <details className="make-aside">
        <summary><h2>{t('qb.cliTitle')}</h2></summary>
        <p className="muted" style={{ margin: '6px 0 10px' }}>{t('qb.cliNote')}</p>
        <pre className="lab-code" lang="en"><code>{'node packages/axioth/bin/axioth.mjs cq --config axioth.cq.json --out board.html\nnode packages/axioth/bin/axioth.mjs cq --config axioth.cq.json --compare cq-baseline.json --md'}</code></pre>
        <p style={{ marginTop: 10 }}><a href={tool} rel="noopener noreferrer">{t('qb.formatLink')} →</a></p>
      </details>
      <MakeDefinition locale={locale} t={t} page="board" next="check" />
    </div>
  );
}
