'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { records, review, scenarios, type Scenario, type Row } from './data';
import s from './studio.module.css';

type Props = {
  locale: string;
  initial: Scenario;
  query: { q?: string; page?: number };
  labels: Record<string, string>;
};
type Translate = (key: string) => string;
const views = ['dashboard', 'graph', 'table'] as const;
const speed = (v: number) => v + ' mm/s';
const usd = (v: number) => '$' + v.toLocaleString('en-US');

function status(row: Row, t: Translate) {
  if (row.flag && row.kind === 'manufacturing') return '+' + Math.round(row.excess * 100) + '%';
  if (row.flag && row.kind === 'supply-chain') return t('delay').replace('{n}', String(row.delay));
  return t(row.reason);
}

function facts(row: Row, t: Translate, locale: string): [string, string | number][] {
  const date = (day: number) =>
    new Date(Date.UTC(2025, 0, day)).toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  switch (row.kind) {
    case 'manufacturing':
      return [
        [t('manufacturing.group'), row.group],
        [t('sensor'), row.sensor],
        [t('manufacturing.value'), speed(row.latest)],
        [t('limit'), speed(row.limit)],
        [t('above'), row.values.filter((v) => v > row.limit).length],
      ];
    case 'supply-chain':
      return [
        [t('supplier'), t(row.supplier)],
        [t('supply-chain.value'), t(row.part)],
        [t('due'), date(row.start)],
        [t('eta'), date(row.arrival)],
        [t('days'), row.delay],
      ];
    case 'royalties':
      return [
        [t('royalties.group'), row.group],
        [t('royalties.value'), usd(row.amount)],
        [t('filled'), row.offers.length],
        ...row.offers.map<[string, string]>((v, i) => [t('offer') + ' ' + (i + 1), usd(v)]),
        [t('difference'), row.difference === null ? t('royalties.third') : usd(row.difference)],
      ];
  }
}

type Selection = { row: Row; rows: Row[]; t: Translate; choose: (row: Row) => void };
function Chart({ row, rows, t, choose }: Selection) {
  if (row.kind === 'manufacturing') {
    const y = (v: number) => 159 - v * 13;
    const points = row.values.map((v, i) => [30 + i * 61, y(v)]);
    return (
      <svg
        className={s.plot}
        viewBox="0 0 490 190"
        role="img"
        aria-label={row.id + ' · ' + row.values.join(', ') + ' mm/s · ' + t('limit') + ' ' + row.limit}
      >
        {[0, 5, 10].map((v) => (
          <g key={v}>
            <path d={`M30 ${y(v)}H470`} stroke="var(--border-2)" />
            <text x="4" y={y(v) + 4}>
              {v}
            </text>
          </g>
        ))}
        <path d={`M30 ${y(row.limit)}H470`} stroke="var(--warn)" strokeDasharray="5 4" />
        <text x="34" y={y(row.limit) - 7} fill="var(--warn)">
          {t('limit')} {row.limit}
        </text>
        <polyline points={points.join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2.7" />
        {points.map(([x, cy], i) => (
          <g key={x}>
            <circle
              cx={x}
              cy={cy}
              r="4"
              fill={row.values[i] > row.limit ? 'var(--warn)' : 'var(--accent)'}
              stroke="var(--bg)"
            >
              <title>{`${i + 8}:00 · ${speed(row.values[i])}`}</title>
            </circle>
            <text x={x} y="180" textAnchor="middle">
              {i + 8}:00
            </text>
          </g>
        ))}
      </svg>
    );
  }
  if (row.kind === 'supply-chain') {
    const orders = rows.filter((r) => r.kind === 'supply-chain');
    const max = Math.max(1, ...orders.map((o) => o.delay));
    return (
      <div className={s.bars}>
        {orders.map((o) => (
          <button key={o.id} aria-pressed={row === o} onClick={() => choose(o)}>
            <b>{o.id}</b>
            <i style={{ width: (o.delay / max) * 100 + '%' }} />
            {status(o, t)}
          </button>
        ))}
      </div>
    );
  }
  const amounts = [row.amount, ...row.offers];
  return (
    <div className={s.bars}>
      {amounts.map((v, i) => (
        <div key={i}>
          <span>{i ? t('offer') + ' ' + i : t('royalties.value')}</span>
          <i style={{ width: (v / Math.max(...amounts)) * 100 + '%' }} />
          <b>{usd(v)}</b>
        </div>
      ))}
      <p>{row.difference === null ? t('royalties.notes') : t('difference') + ' ' + usd(row.difference)}</p>
    </div>
  );
}

function Graph({ row, rows, t, choose }: Selection) {
  const peers = rows.map((r) => (
    <button key={r.id} aria-pressed={r === row} onClick={() => choose(r)}>
      <b>{r.id}</b>
      <span className={r.flag ? s.warn : s.ok}>{status(r, t)}</span>
    </button>
  ));
  const node = (label: string) => <b>{label}</b>;
  const columns =
    row.kind === 'manufacturing'
      ? [
          [t('manufacturing.group'), node(row.group)],
          [t('manufacturing.id'), peers],
          [t('sensor'), node(row.sensor)],
        ]
      : row.kind === 'supply-chain'
        ? [
            [t('supplier'), node(t(row.supplier))],
            [t('supply-chain.value'), node(t(row.part))],
            [t('supply-chain.id'), peers],
          ]
        : [
            [t('royalties.id'), peers],
            [t('filled'), row.offers.length ? row.offers.map((v, i) => <b key={i}>{usd(v)}</b>) : node(t('none'))],
            [t('royalties.status'), node(t(row.reason))],
          ];
  return (
    <>
      <div className={s.graph}>
        {columns.map(([title, content], i) => (
          <div key={i}>
            <strong>{title}</strong>
            {content}
          </div>
        ))}
      </div>
      <p>{t('hint')}</p>
    </>
  );
}

export default function StudioBoard({ locale, initial, query, labels }: Props) {
  const t = (key: string) => labels['studioCase.' + key];
  const label = (key: string) => t(initial + '.' + key);
  const [group, setGroup] = useState('');
  const [only, setOnly] = useState(true);
  const [id, setId] = useState('');
  const [view, setView] = useState<(typeof views)[number]>('dashboard');
  const detail = useRef<HTMLElement>(null);
  const rows = records(initial);
  const { all, flagged, list, current, peers } = review(rows, group, only, id);
  const dense = view === 'table';
  const groupName = (key: string) => (initial === 'supply-chain' ? t(key) : key);
  const third =
    initial === 'manufacturing'
      ? speed(Math.max(...all.map((r) => (r.kind === 'manufacturing' ? r.latest : 0))))
      : initial === 'supply-chain'
        ? new Set(flagged.map((r) => r.kind === 'supply-chain' && r.part)).size
        : all.filter((r) => r.kind === 'royalties' && r.difference === null).length;
  function choose(row: Row) {
    setId(row.id);
    if (!row.flag) setOnly(false);
    if (window.matchMedia('(max-width:800px)').matches) {
      const origin = document.activeElement;
      requestAnimationFrame(() => {
        if (document.activeElement === origin) detail.current?.focus();
      });
    }
  }
  return (
    <section id="studio" aria-labelledby="studio-title" className={s.studio}>
      <div className={s.flex}>
        <nav aria-label={t('title')}>
          {scenarios.map((key) => (
            <Link
              key={key}
              aria-current={key === initial ? 'page' : undefined}
              href={{ pathname: `/${locale}/cases`, query: { case: key, ...query }, hash: 'studio' }}
            >
              {t(key)}
            </Link>
          ))}
        </nav>
        <small>{t('sample')}</small>
      </div>
      <h1 id="studio-title" tabIndex={-1}>{label('question')}</h1>
      <p>{label('rule')}</p>
      <div className={s.tools}>
        <h2>
          Studio <small> / {label('title')}</small>
        </h2>
        <div className={s.views}>
          {views.map((v) => (
            <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>
              {t(v)}
            </button>
          ))}
        </div>
        <div>
          <select
            aria-label={label('group')}
            value={group}
            onChange={(e) => {
              setGroup(e.target.value);
              setId('');
            }}
          >
            <option value="">
              {label('group')} · {t('all')}
            </option>
            {[...new Set(rows.map((r) => r.group))].map((g) => (
              <option key={g} value={g}>
                {groupName(g)}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              setGroup('');
              setId('');
              setOnly(true);
            }}
          >
            {t('reset')}
          </button>
        </div>
      </div>
      {!dense && (
        <div className={s.metrics} aria-live="polite">
          <div>
            {label('total')}
            <strong>{all.length}</strong>
          </div>
          <div>
            {t('review')}
            <strong className={s.warn}>{flagged.length}</strong>
          </div>
          <div>
            {label('third')}
            <strong>{third}</strong>
          </div>
        </div>
      )}
      <div className={s.panel}>
        <div>
          {current && !dense && (
            <>
              <h2>
                {view === 'graph' ? t('connections') : label('chart')} <small>{current.id}</small>
              </h2>
              {view === 'graph' ? (
                <Graph row={current} rows={peers} t={t} choose={choose} />
              ) : (
                <Chart row={current} rows={all} t={t} choose={choose} />
              )}
            </>
          )}
          <div className={s.flex}>
            <h2 aria-live="polite">
              {only ? t('list') : label('total')} · {list.length}
            </h2>
            <button
              onClick={() => {
                setOnly(!only);
                setId(current?.id ?? '');
              }}
            >
              {t(only ? 'showAll' : 'only')}
            </button>
          </div>
          {current ? (
            <div className={dense ? s.dense : s.list}>
              <div className={s.row}>
                <span>{label('id')}</span>
                {dense && <span>{label('group')}</span>}
                <span>{label('value')}</span>
                <span>{label('status')}</span>
              </div>
              {list.map((r) => (
                <button className={s.row} key={r.id} aria-pressed={current === r} onClick={() => choose(r)}>
                  <b>{r.id}</b>
                  {dense && <span>{groupName(r.group)}</span>}
                  <span>
                    {r.kind === 'manufacturing'
                      ? speed(r.latest)
                      : r.kind === 'supply-chain'
                        ? t(r.part)
                        : usd(r.amount)}
                  </span>
                  <span className={r.flag ? s.warn : s.ok}>{status(r, t)}</span>
                </button>
              ))}
            </div>
          ) : (
            <p role="status">{t('empty')}</p>
          )}
        </div>
        <aside ref={detail} tabIndex={-1} aria-live="polite">
          {current ? (
            <>
              <div className={s.flex}>
                <h2>{current.id}</h2>
                <strong className={current.flag ? s.warn : s.ok}>{t(current.reason)}</strong>
              </div>
              <p>{label('path')}</p>
              <dl>
                {facts(current, t, locale).map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <h3>{t('next')}</h3>
              <p>{t(current.flag ? current.reason + '.next' : 'passed')}</p>
              {!dense && (
                <button
                  onClick={() => {
                    setView(view === 'graph' ? 'dashboard' : 'graph');
                    document.getElementById('studio-title')?.focus();
                  }}
                >
                  {t(view === 'graph' ? 'dashboard' : 'graph')} →
                </button>
              )}
            </>
          ) : (
            <h2>{t('clear')}</h2>
          )}
        </aside>
      </div>
      <div className={s.footer}>
        <details>
          <summary>{t('notes')}</summary>
          <p>{label('notes')}</p>
        </details>
        <Link className="btn" prefetch={false} href={`/${locale}/contact?case=${initial}`}>
          {t('cta')} →
        </Link>
      </div>
    </section>
  );
}
