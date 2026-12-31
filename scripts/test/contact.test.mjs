import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { POST } from '../../src/app/api/contact/route.ts';

const url = 'https://hub.invalid/api/contact';
const fields = { email: 'reader@example.invalid', message: 'Question' };
function submit(body, headers = {}) {
  return POST(new Request(url, {
    method: 'POST', body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', Origin: 'https://hub.invalid', ...headers },
  }));
}

test('contact validates and delivers to a mock mailbox only', async t => {
  const original = process.env;
  process.env = {
    ...original, CONTACT_FROM: 'sender@example.invalid', CONTACT_TO: 'owner@example.invalid',
    RESEND_API_KEY: randomUUID(),
  };
  t.after(() => { process.env = original; });
  const inbox = new Map();
  const mock = t.mock.method(globalThis, 'fetch', async (endpoint, init) => {
    assert.equal(endpoint, 'https://api.resend.com/emails');
    assert.equal(init.headers.Authorization, 'Bearer ' + process.env.RESEND_API_KEY);
    assert.ok(init.signal instanceof AbortSignal);
    const key = init.headers['Idempotency-Key'];
    assert.match(key, /^[a-f0-9]{64}$/);
    if (!inbox.has(key)) inbox.set(key, JSON.parse(init.body));
    return Response.json({ id: randomUUID() });
  });

  for (const bad of [
    { website: 'bot' }, { email: 'a@b' }, { email: 'a@b.invalid\nCc:x' }, { email: ['bad'] },
    { message: '  ' }, { message: 'x'.repeat(3001) }, { message: null }, { name: 'x'.repeat(81) },
    { name: 'a\rb' }, { case: 'unknown' }, { case: ['manufacturing'] }, { extra: 'x'.repeat(20001) },
  ]) assert.equal((await submit({ ...fields, ...bad })).status, 400);
  assert.equal((await submit(fields, { Origin: 'https://elsewhere.invalid' })).status, 403);
  assert.equal((await submit(fields, { 'Content-Type': 'text/plain' })).status, 415);
  for (const name of ['CONTACT_FROM', 'CONTACT_TO', 'RESEND_API_KEY']) {
    const saved = process.env[name];
    delete process.env[name];
    assert.equal((await submit(fields)).status, 503);
    process.env[name] = saved;
  }
  assert.equal(mock.mock.callCount(), 0);

  const full = { ...fields, case: 'supply-chain', name: 'Kim', to: 'ignored@example.invalid' };
  for (const body of [full, full, fields]) assert.deepEqual(await (await submit(body)).json(), { accepted: true });
  assert.equal(inbox.size, 2);
  assert.deepEqual([...inbox.values()][0], {
    from: process.env.CONTACT_FROM, to: [process.env.CONTACT_TO], reply_to: fields.email,
    subject: 'Ontology Hub contact / supply-chain',
    text: 'Email: reader@example.invalid\nName: Kim\nCase: supply-chain\n\nQuestion',
  });

  const retry = { ...fields, email: 'retry@example.invalid', case: 'royalties' };
  for (const result of [Response.json({}), Response.json({ id: ' ' }), new Response('bad'), new Response(null, { status: 429 })]) {
    mock.mock.mockImplementationOnce(async () => result);
    assert.equal((await submit(retry)).status, 502);
  }
  mock.mock.mockImplementationOnce(async () => { throw new DOMException('timeout', 'TimeoutError'); });
  const data = { ...fields, case: 'manufacturing' };
  assert.equal((await submit(data)).status, 502);
  assert.equal((await submit(data)).status, 200);
  assert.equal(mock.mock.calls.at(-1).arguments[1].headers['Idempotency-Key'],
    mock.mock.calls.at(-2).arguments[1].headers['Idempotency-Key']);
  assert.equal((await submit(data)).status, 429);

  let release;
  let notify;
  const started = new Promise(resolve => { notify = resolve; });
  mock.mock.mockImplementationOnce(() => new Promise(resolve => {
    release = resolve;
    notify();
  }));
  const concurrent = { ...fields, email: 'concurrent@example.invalid' };
  const first = submit(concurrent);
  await started;
  assert.equal((await submit(concurrent)).status, 409);
  release(Response.json({ id: randomUUID() }));
  assert.equal((await first).status, 200);
});
