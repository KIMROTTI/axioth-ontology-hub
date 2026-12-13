export type ConceptRef = { id: string; kind: 'class' | 'property'; label: string; count: number; signature: string | null; generic: boolean; terms: { slug: string; iri: string }[] };
type Tier = 'common' | 'some' | 'none';
export type Question = {
  question: string; orig: string; type: string; role: 'scoping' | 'validating' | null; layer: 'abox' | 'tbox' | 'axiom' | null; tier: Tier; concepts: ConceptRef[]; together: { slug: string; name: string }[]; togetherCount: number;
  standards: { slug: string; name: string; standard: string }[]; mostReused: { slug: string; name: string; reusedBy: number } | null;
  keep: boolean; priority: '' | 'must' | 'should' | 'could'; n: number; run: number;
  /** 전문가 패널로 만든 질문이면 누가 제안·동의·반대했는지. */
  voices?: Voices;
};
// 전문가 패널. 언어 모델이 흉내 내는 관점이며 실제 사람이 아니다.
export type Persona = { id: string; role: string; concerns: string };
export type Draft = { persona: string; questions: { question: string; why: string }[] };
export type Voices = { from: string[]; support: string[]; objections: { persona: string; reason: string }[] };
export type Discussion = { personas: Persona[]; drafts: Draft[]; issues: { topic: string; positions: { persona: string; view: string }[] }[]; notes: { persona: string; says: string }[] };
export type Panel = { purpose: string; personas: Persona[] };
type Source = { slug: string; name: string; prefix: string; version: string | null; iri: string | null; sha256: string | null; standard: string | null; reusedBy: number };
export type Candidate = { slug: string; name: string; prefix: string; score?: number; shared?: string[]; picked: boolean };
export type Plan = { purpose: string; keywords: string[]; ticket: string; ontologies: Candidate[] };
export type Run = { at: string; method?: 'single' | 'panel'; language: string; count: number; promptVersion: string; model: string; keywordModel: string; linkModel?: string; linked?: boolean; temperature: number; catalogue: string; focus: string | null; avoided: number; wide: number; sources: Source[] };
export type Test = { form: string; query: string; note: string; vocab: 'draft' | 'skeleton' };
export type Saved = { v: 2; lang: string; purpose: string; count: number; plan: Plan | null; questions: Question[]; runs: Run[]; design?: Record<string, string>; tests?: Record<number, Test>; mineText?: string; usePanel?: boolean; panel?: Panel | null; discussion?: Discussion | null };

// Workspace reads the Hub v2 snapshot. Project only portable fields, even
// when an older browser snapshot or an API response carries extra keys.
const persona = ({ id, role, concerns }: Persona) => ({ id, role, concerns });
export function questionDraftFile(d: Saved): string | null {
  const { lang, purpose, count, plan, mineText, usePanel, panel, discussion } = d;
  const json = JSON.stringify({
    v: 2, lang, purpose, count,
    plan: plan && {
      purpose: plan.purpose, keywords: plan.keywords,
      ontologies: plan.ontologies.map(({ slug, name, prefix, score, shared, picked }) => ({ slug, name, prefix, score, shared, picked })),
    },
    questions: d.questions.map(({ question, orig, n, run, type, role, layer, tier, keep, priority, concepts, together, togetherCount, standards, mostReused, voices }) => ({
      question, orig, n, run, type, role, layer, tier, keep, priority,
      concepts: concepts.map(({ id, label, kind, count, signature, generic, terms }) => ({
        id, label, kind, count, signature, generic, terms: terms.map(({ slug, iri }) => ({ slug, iri })),
      })),
      together: together.map(({ slug, name }) => ({ slug, name })), togetherCount,
      standards: standards.map(({ slug, name, standard }) => ({ slug, name, standard })),
      mostReused: mostReused && { slug: mostReused.slug, name: mostReused.name, reusedBy: mostReused.reusedBy },
      voices: voices && {
        from: voices.from, support: voices.support,
        objections: voices.objections.map(({ persona, reason }) => ({ persona, reason })),
      },
    })),
    runs: d.runs.map(({ at, method, language, count, promptVersion, model, keywordModel, linkModel, linked, temperature, catalogue, focus, avoided, wide, sources }) => ({
      at, method, language, count, promptVersion, model, keywordModel, linkModel, linked, temperature, catalogue, focus, avoided, wide,
      sources: sources.map(({ slug, name, prefix, version, iri, sha256, standard, reusedBy }) => ({ slug, name, prefix, version, iri, sha256, standard, reusedBy })),
    })),
    design: d.design,
    tests: Object.fromEntries(Object.entries(d.tests ?? {}).map(([n, { query, form, note, vocab }]) => [n, { query, form, note, vocab }])),
    mineText, usePanel,
    panel: panel && { purpose: panel.purpose, personas: panel.personas.map(persona) },
    discussion: discussion && {
      personas: discussion.personas.map(persona),
      drafts: discussion.drafts.map(({ persona, questions }) => ({ persona, questions: questions.map(({ question, why }) => ({ question, why })) })),
      issues: discussion.issues.map(({ topic, positions }) => ({ topic, positions: positions.map(({ persona, view }) => ({ persona, view })) })),
      notes: discussion.notes.map(({ persona, says }) => ({ persona, says })),
    },
  });
  return new Blob([json]).size <= 5 * 1024 * 1024 ? json : null;
}
