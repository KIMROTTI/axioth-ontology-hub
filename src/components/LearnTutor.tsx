'use client';
// AI와 같이 배우기 (ADR 0016). 배우기 화면 맨 위에 있다.
// 예시 온톨로지를 고르거나 고르지 않고, 언어 모델을 선생으로 만드는 프롬프트를 가져간다.
// 이 사이트는 프롬프트를 만들기만 하고 어디로도 보내지 않는다: 보내는 것은 배우는 사람이다.
import { useEffect, useMemo, useState } from 'react';
import { EXAMPLE_IDS, EXAMPLES, tutorPrompt, type Choice, type Lang } from '../../content/learn-tutor';

type S = Record<string, string>;
const KEY = 'axioth:learn:example';
const CHOICES: Choice[] = ['none', ...EXAMPLE_IDS];
const isChoice = (v: unknown): v is Choice => typeof v === 'string' && (CHOICES as string[]).includes(v);

export default function LearnTutor({ lang, s, lessonUrls }: { lang: Lang; s: S; lessonUrls: string[] }) {
  // 처음에는 고르지 않은 상태다. 고른 것은 브라우저에 기억한다.
  const [example, setExample] = useState<Choice>('none');
  const [copied, setCopied] = useState(false);
  useEffect(() => { try { const v = localStorage.getItem(KEY); if (isChoice(v)) setExample(v); } catch { /* 저장소를 못 쓰면 기본값 */ } }, []);
  const choose = (id: Choice) => { setExample(id); try { localStorage.setItem(KEY, id); } catch { /* 무시 */ } };
  const prompt = useMemo(() => tutorPrompt({ example, lang, lessonUrls }), [example, lang, lessonUrls]);
  const copy = async () => { try { await navigator.clipboard.writeText(prompt); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* 복사가 막힌 환경에서는 아래에서 직접 고른다 */ } };
  // 프롬프트를 주소에 실어 보내지 않는다: 한글은 주소로 바꾸면 8천 자를 넘겨 받는 쪽에서 잘릴 수 있다. 복사해 두고 새 창을 연다.
  const open = (url: string) => { void copy(); window.open(url, '_blank', 'noopener,noreferrer'); };
  return (
    <section className="lt" aria-labelledby="lt-h">
      <h2 id="lt-h">{s.title}</h2>
      <div className="lt-pick" role="radiogroup" aria-label={s.pick}>
        {CHOICES.map((id) => (
          <button key={id} type="button" role="radio" aria-checked={example === id} onClick={() => choose(id)}>
            <strong>{id === 'none' ? s.none : EXAMPLES[id].name[lang]}</strong><span>{id === 'none' ? s.noneNote : EXAMPLES[id].blurb[lang]}</span>
          </button>
        ))}
      </div>
      <div className="lt-actions">
        <button type="button" className="btn" onClick={copy}>{copied ? s.copied : s.copy}</button>
        <button type="button" className="btn ghost" onClick={() => open('https://chatgpt.com/')}>{s.openChatGPT} <span aria-hidden="true">↗</span></button>
        <button type="button" className="btn ghost" onClick={() => open('https://claude.ai/new')}>{s.openClaude} <span aria-hidden="true">↗</span></button>
      </div>
      <details className="lt-prompt">
        <summary>{s.showPrompt}</summary>
        <pre lang={lang}>{prompt}</pre>
      </details>
    </section>
  );
}
