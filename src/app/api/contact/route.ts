import { createHmac } from 'node:crypto';
import { cases, maxMessage, maxName, validEmail } from '../../../lib/contact.mjs';

const attempts = new Map<string, { expires: number; count: number }>();
const pending = new Set<string>();
const maxBytes = 20000;

function limited(key: string) {
  const now = Date.now();
  for (const [id, entry] of attempts) if (entry.expires <= now) attempts.delete(id);
  let entry = attempts.get(key);
  if (!entry) {
    if (attempts.size >= 5000) return true;
    entry = { expires: now + 600000, count: 0 };
    attempts.set(key, entry);
  }
  return ++entry.count > 5;
}

async function readBody(request: Request) {
  if (!request.body || Number(request.headers.get('content-length')) > maxBytes) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
}

function parse(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { email, message, name = '', case: topic = '', website = '' } = value as Record<string, unknown>;
  if (website !== '' || typeof email !== 'string' || !validEmail(email) ||
      typeof name !== 'string' || name.length > maxName || /\p{Cc}/u.test(name) ||
      typeof topic !== 'string' || (topic && !cases.includes(topic)) ||
      typeof message !== 'string' || message.length > maxMessage || !message.trim() ||
      /\p{Cc}/u.test(message.replace(/[\r\n\t]/g, ''))) return null;
  return { email, name: name.trim(), topic, message: message.trim() };
}

function fail(status: number) {
  return Response.json({ accepted: false }, { status });
}

export async function POST(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail(415);
  const origin = request.headers.get('origin');
  // Next can normalize the internal URL to localhost behind a proxy.
  const host = request.headers.get('host') ?? new URL(request.url).host;
  const site = request.headers.get('sec-fetch-site');
  if ((site && site !== 'same-origin') ||
      (origin && origin !== 'https://' + host && origin !== 'http://' + host)) return fail(403);
  const data = parse(await readBody(request).catch(() => null));
  if (!data) return fail(400);

  const { CONTACT_TO: to, CONTACT_FROM: from, RESEND_API_KEY: key } = process.env;
  if (!key?.trim() || !validEmail(to) || !validEmail(from)) return fail(503);

  const digest = (text: string) => createHmac('sha256', key).update(text).digest('hex');
  const ip = request.headers.get('x-vercel-forwarded-for') || request.headers.get('x-forwarded-for')?.split(',')[0];
  if ((ip && limited(digest('ip:' + ip))) || limited(digest('email:' + data.email.toLowerCase()))) return fail(429);

  const body = JSON.stringify({
    from, to: [to], reply_to: data.email,
    subject: 'Ontology Hub contact' + (data.topic ? ' / ' + data.topic : ''),
    text: ['Email: ' + data.email, 'Name: ' + (data.name || '-'), 'Case: ' + (data.topic || '-'), '', data.message].join('\n'),
  });
  // Same normalized mail yields the same provider key across instances and uncertain retries.
  const id = digest(body);
  if (pending.has(id)) return fail(409);
  pending.add(id);
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', body, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', 'Idempotency-Key': id },
    });
    if (!response.ok) return fail(502);
    const result = await response.json();
    if (result?.error || typeof result?.id !== 'string' || !result.id.trim()) return fail(502);
    return Response.json({ accepted: true });
  } catch {
    return fail(502);
  } finally {
    pending.delete(id);
  }
}
