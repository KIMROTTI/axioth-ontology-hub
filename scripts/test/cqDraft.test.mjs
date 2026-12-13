import assert from 'node:assert/strict';
import test from 'node:test';
import { questionDraftFile } from '../../src/lib/cqDraft.ts';

const purpose = 'Track loans in a library';
const personas = [{ id: 'A', role: 'Reader', concerns: 'Dates' }, { id: 'B', role: 'Staff', concerns: 'Returns' }];
const source = { slug: 'library', name: 'Library', prefix: 'lib' };
const draft = {
  v: 2, lang: 'ko', purpose, count: 10,
  plan: { purpose, keywords: ['library'], ontologies: [{ ...source, picked: false, score: 92, shared: ['library'] }] },
  questions: [true, false].map((keep, n) => ({
    n, run: n, keep, priority: keep ? 'must' : '', type: 'lookup', tier: 'some',
    orig: 'Due date?', question: keep ? 'When is the book due?' : 'Due date?',
    role: 'validating', layer: 'abox', together: [], togetherCount: 0, standards: [], mostReused: null,
    concepts: [{ id: 'c1', label: 'Book', kind: 'class', count: 1, signature: null, generic: false, terms: [{ slug: 'library', iri: 'urn:Book' }] }],
    voices: { from: ['A1'], support: ['A'], objections: [{ persona: 'B', reason: 'Ambiguous' }] },
  })),
  runs: ['en', 'ko'].map(language => ({
    language, at: '2026-12-01T00:00:00Z', model: 'synthetic', method: 'panel', wide: 3, count: 1,
    promptVersion: '1', keywordModel: 'synthetic', linkModel: 'synthetic', linked: true, temperature: 0,
    catalogue: 'example', focus: null, avoided: 0, sources: [{ ...source, iri: 'urn:library', reusedBy: 1 }],
  })),
  design: { 'rigid:c1': 'yes' },
  tests: { 0: { query: 'ASK { ?s a <urn:Book> }', form: 'ASK', note: 'Book', vocab: 'draft' } },
  mineText: '<urn:Book> a <http://www.w3.org/2002/07/owl#Class> .',
  usePanel: true, panel: { purpose, personas },
  discussion: {
    personas, drafts: [{ persona: 'A', questions: [{ question: 'Due date?', why: 'Reminders' }] }],
    issues: [{ topic: 'Dates', positions: [{ persona: 'B', view: 'Specify time zone' }] }],
    notes: [{ persona: 'A', says: 'Include renewals' }],
  },
};

test('v2 preserves the full review and leaves browser-only fields in storage', () => {
  const saved = structuredClone(draft);
  saved.plan.ticket = 'temporary';
  saved.plan.ontologies[0].apiKey = 'private';
  saved.runs[0].request = { token: 'private' };
  saved.questions[1].voices.secret = 'private';
  saved.testRuns = { 0: { rows: ['private'] } };
  assert.deepEqual(JSON.parse(questionDraftFile(saved)), draft);
  assert.equal(saved.plan.ticket, 'temporary');
});

test('purpose-only drafts and Workspace byte limit', () => {
  const initial = { v: 2, lang: 'ja', purpose, count: 10, plan: null, questions: [], runs: [], tests: {} };
  assert.deepEqual(JSON.parse(questionDraftFile(initial)), initial);
  assert.equal(questionDraftFile({ ...initial, mineText: '本'.repeat(2_000_000) }), null);
});
