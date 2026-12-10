'use client';
// AI와 같이 배우기 (ADR 0016).
//   배우기 화면 맨 위: 예시 온톨로지를 고르고, 그 온톨로지로 가르치는 선생이 되는 프롬프트를 가져간다.
//   수업 화면: 그 수업의 개념을 고른 예시로 보여 주고, 그 수업만 연습하는 프롬프트를 가져간다.
// 고른 예시는 브라우저에 기억한다. 이 사이트는 프롬프트를 만들기만 하고 어디로도 보내지 않는다: 보내는 것은 배우는 사람이다.
import { useEffect, useMemo, useState } from 'react';
import { EXAMPLE_IDS, EXAMPLES, inLesson, tutorPrompt, type ExampleId, type Lang, type Mode } from '../../content/learn-tutor';

type S = Record<string, string>;
const KEY = 'axioth:learn:example', MODE_KEY = 'axioth:learn:mode', EVENT = 'axioth:learn-example';
const isExample = (v: unknown): v is ExampleId => typeof v === 'string' && (EXAMPLE_IDS as string[]).includes(v);

/** 고른 예시. 한 화면의 여러 곳이 같이 바뀌도록 이벤트로 알린다. */
function useExample(): [ExampleId, (id: ExampleId) => void] {
  const [example, setExample] = useState<ExampleId>('library');
  useEffect(() => {
    const read = () => { try { const v = localStorage.getItem(KEY); if (isExample(v)) setExample(v); } catch { /* 저장소를 못 쓰면 기본값 */ } };
    read();
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, []);
  const choose = (id: ExampleId) => { setExample(id); try { localStorage.setItem(KEY, id); } catch { /* 무시 */ } window.dispatchEvent(new Event(EVENT)); };
  return [example, choose];
}

function Actions({ prompt, s }: { prompt: string; s: S }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(prompt); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* 복사가 막힌 환경에서는 아래에서 직접 고른다 */ } };
  // 프롬프트를 주소에 실어 보내지 않는다: 한글은 주소로 바꾸면 8천 자를 넘겨 받는 쪽에서 잘릴 수 있다. 복사해 두고 새 창을 연다.
  const open = (url: string) => { void copy(); window.open(url, '_blank', 'noopener,noreferrer'); };
  return (
    <div className="lt-actions">
      <button type="button" className="btn" onClick={copy}>{copied ? s.copied : s.copy}</button>
      <button type="button" className="btn ghost" onClick={() => open('https://chatgpt.com/')}>{s.openChatGPT} <span aria-hidden="true">↗</span></button>
      <button type="button" className="btn ghost" onClick={() => open('https://claude.ai/new')}>{s.openClaude} <span aria-hidden="true">↗</span></button>
    </div>
  );
}

function Picker({ example, choose, lang, label }: { example: ExampleId; choose: (id: ExampleId) => void; lang: Lang; label: string }) {
  return (
    <div className="lt-pick" role="radiogroup" aria-label={label}>
      {EXAMPLE_IDS.map((id) => (
        <button key={id} type="button" role="radio" aria-checked={example === id} onClick={() => choose(id)}>
          <strong>{EXAMPLES[id].name[lang]}</strong><span>{EXAMPLES[id].blurb[lang]}</span>
        </button>
      ))}
    </div>
  );
}

/** 배우기 화면 맨 위. */
export default function LearnTutor({ lang, s, lessonUrls }: { lang: Lang; s: S; lessonUrls: string[] }) {
  const [example, choose] = useExample();
  const [mode, setMode] = useState<Mode>('concepts');
  useEffect(() => { try { const v = localStorage.getItem(MODE_KEY); if (v === 'concepts' || v === 'code') setMode(v); } catch { /* 무시 */ } }, []);
  const pickMode = (m: Mode) => { setMode(m); try { localStorage.setItem(MODE_KEY, m); } catch { /* 무시 */ } };
  const prompt = useMemo(() => tutorPrompt({ example, mode, lang, lessonUrls }), [example, mode, lang, lessonUrls]);
  return (
    <section className="lt" aria-labelledby="lt-h">
      <h2 id="lt-h">{s.title}</h2>
      <Picker example={example} choose={choose} lang={lang} label={s.pick} />
      <div className="lt-row">
        <div className="lt-mode" role="radiogroup" aria-label={s.mode}>
          {(['concepts', 'code'] as const).map((m) => <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => pickMode(m)}>{m === 'concepts' ? s.modeConcepts : s.modeCode}</button>)}
        </div>
        <Actions prompt={prompt} s={s} />
      </div>
      <details className="lt-prompt">
        <summary>{s.showPrompt}</summary>
        <pre lang={lang}>{prompt}</pre>
      </details>
    </section>
  );
}

/** 수업 화면: 고른 예시로 본 이 수업의 개념과, 이 수업만 연습하는 프롬프트. */
export function LessonExample({ lang, s, lesson }: { lang: Lang; s: S; lesson: { slug: string; title: string; url: string } }) {
  const [example, choose] = useExample();
  const snippet = inLesson(lesson.slug, example, lang);
  const prompt = useMemo(() => tutorPrompt({ example, mode: 'concepts', lang, lesson }), [example, lang, lesson]);
  return (
    <aside className="lt-lesson" aria-label={s.inExample}>
      <div className="lt-lesson-head">
        <strong>{s.inExample}</strong>
        <select aria-label={s.pick} value={example} onChange={(e) => choose(e.target.value as ExampleId)}>
          {EXAMPLE_IDS.map((id) => <option key={id} value={id}>{EXAMPLES[id].name[lang]}</option>)}
        </select>
      </div>
      {snippet && <><p lang={lang}>{snippet.note}</p><pre>{snippet.code}</pre></>}
      <div className="lt-lesson-foot"><span className="small muted">{s.practice}</span><Actions prompt={prompt} s={s} /></div>
    </aside>
  );
}
