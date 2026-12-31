'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { records, review, scenarios, type Scenario } from './data';
import s from './studio.module.css';

type Props = { locale: string; initial: Scenario; query: { q?: string; page?: number }; labels: Record<string, string> };

export default function StudioBoard({ locale, initial, query, labels }: Props) {
  const t = (key: string) => labels['studioCase.' + key];
  const [group, setGroup] = useState('');
  const [reason, setReason] = useState('');
  const [id, setId] = useState('');
  const select = useRef<HTMLSelectElement>(null);
  const rows = records(initial, locale);
  const { total, flagged, bars, list } = review(rows, group, reason);
  const current = list.find(row => row.id === id) ?? list[0];

  function filter(group: string, reason: string) {
    setGroup(group);
    setReason(reason);
    setId('');
  }

  return (
    <section id="studio" className={s.studio} aria-labelledby="studio-title">
      <div className={s.heading}>
        <h2 id="studio-title">{t('title')}</h2>
        <span>{t('sample')}</span>
      </div>
      <nav aria-label={t('title')}>
        {scenarios.map(key => (
          <Link key={key} aria-current={key === initial ? 'page' : undefined}
            ref={link => {
              if (link && key === initial && link.parentElement) {
                const nav = link.parentElement;
                nav.scrollLeft = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
              }
            }}
            href={{ pathname: `/${locale}/cases`, query: { case: key, ...query }, hash: "studio" }} className="btn ghost">{t(key)}</Link>
        ))}
      </nav>
      <h3>{t(initial + '.question')}</h3>
      <p>{t(initial + '.rule')}</p>
      <div className={s.board}>
        <div className={s.tools}>
          <label>{t(initial + '.group')}
            <select ref={select} value={group} onChange={e => filter(e.target.value, reason)}>
              <option value="">{t('all')}</option>
              {[...new Set(rows.map(row => row.group))].map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          <button className="btn ghost" onClick={() => filter('', '')}>{t('reset')}</button>
        </div>
        <div className={s.split}>
          <div className={s.metrics} aria-live="polite">
            {[total, flagged, total - flagged].map((value, i) => (
              <div key={i}>{t(['total', 'review', 'clear'][i])}<strong>{value.toLocaleString(locale)}</strong></div>
            ))}
          </div>
          <div>
            <h3>{t('reasons')}</h3>
            <p>{t('hint')}</p>
            {bars.map(({ key, count, share }) => (
              <button key={key} className={s.line} aria-pressed={reason === key}
                onClick={() => filter(group, reason === key ? '' : key)}>
                {t(key)}<span className={s.track}><span style={{ width: share * 100 + '%' }} /></span>
                {count.toLocaleString(locale)}
              </button>
            ))}
          </div>
        </div>
        <div className={s.split}>
          <div>
            <h3 aria-live="polite">{t('list')} · {list.length.toLocaleString(locale)}{reason && ' · ' + t(reason)}</h3>
            {list.map(row => (
              <button className={s.line} key={row.id} aria-pressed={row === current}
                onClick={() => setId(row.id)}>
                <code>{row.id}</code><span>{row.group} · {t(row.reason)} {row.priority} →</span>
              </button>
            ))}
            {!current && <>
              <p>{t('empty')}</p>
              <button className="btn ghost" onClick={() => { filter('', ''); select.current?.focus(); }}>{t('reset')}</button>
            </>}
          </div>
          {current && <div className={s.detail} aria-live="polite">
            <h3>{current.id} · <b>{t(current.reason)}</b></h3>
            <dl>{current.facts.map(([key, value]) => (
              <div key={key + value}><dt>{t(key)}</dt><dd>{value}</dd></div>
            ))}</dl>
            <h3>{t('next')}</h3>
            {t(current.reason + '.next')}
          </div>}
        </div>
      </div>
      <div className={s.action}>
        <Link className="btn" prefetch={false} href={`/${locale}/contact?case=${initial}`}>{t('cta')} →</Link>
      </div>
    </section>
  );
}
