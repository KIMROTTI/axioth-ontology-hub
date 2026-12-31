'use client';

import { useRef, useState, type FormEvent } from 'react';
import { cases, maxEmail, maxMessage, maxName, validEmail } from '@/lib/contact.mjs';

type Props = { initialCase: string; locale: string; labels: Record<string, string> };

export default function ContactForm({ initialCase, locale, labels }: Props) {
  const t = (key: string) => labels['contact.' + key];
  const [status, setStatus] = useState('');
  const [length, setLength] = useState(0);
  const [topic, setTopic] = useState(initialCase);
  const lock = useRef(false);
  const busy = status === 'pending';
  const optional = <small>{t('optional')}</small>;

  function changeCase(value: string) {
    setTopic(value);
    window.history.replaceState(null, '', location.pathname + (value ? '?case=' + value : ''));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    if (!validEmail(fields.get('email')) || !String(fields.get('message')).trim()) {
      setStatus('invalid');
      return;
    }
    lock.current = true;
    setStatus('pending');
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(fields)),
        signal: AbortSignal.timeout(12000),
        redirect: 'error',
      });
      if (response.ok && (await response.json())?.accepted === true) {
        form.reset();
        changeCase('');
        setLength(0);
        setStatus('success');
      } else {
        setStatus(response.status === 429 ? 'limit' : response.status === 400 ? 'invalid' : 'error');
      }
    } catch {
      setStatus('error');
    } finally {
      lock.current = false;
    }
  }

  return (
    <form method="post" onSubmit={submit} onInput={() => { if (!lock.current) setStatus(''); }}>
      <fieldset disabled={busy}>
        <input type="text" name="website" hidden tabIndex={-1} autoComplete="off" />
        <div className="contact-pair">
          <label>{t('email')}<input type="email" name="email" required autoComplete="email" maxLength={maxEmail} /></label>
          <label>{t('name')} {optional}<input name="name" autoComplete="name" maxLength={maxName} /></label>
        </div>
        <label>{t('case')} {optional}
          <select name="case" value={topic} onChange={e => changeCase(e.target.value)}>
            <option value="">{t('none')}</option>
            {cases.map(id => <option key={id} value={id}>{t(id)}</option>)}
          </select>
        </label>
        <label>{t('message')}
          <small className="contact-count">{length.toLocaleString(locale)} / {maxMessage.toLocaleString(locale)}</small>
          <textarea name="message" required maxLength={maxMessage} onChange={e => setLength(e.target.value.length)} />
        </label>
        <small>{t('privacy')}</small>
        <button className="btn" type="submit">{t(busy ? 'pending' : 'send')}</button>
      </fieldset>
      <p role="status" data-success={status === 'success'}>{status && !busy && t(status)}</p>
    </form>
  );
}
