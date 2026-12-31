// Synthetic snapshots. Each source record contributes to at most one review reason.
export const scenarios = ['manufacturing', 'supply-chain', 'royalties'] as const;
export type Scenario = typeof scenarios[number];
type Row = {
  id: string;
  group: string;
  reason: string | null;
  priority?: string;
  facts: [string, string][];
};

export function records(scenario: Scenario, locale: string): Row[] {
  const number = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 1 });
  if (scenario === 'manufacturing') {
    // One monitored signal per machine, vibration in mm/s or temperature in °C.
    const readings = [
      ['A', 'vibration', 8.4], ['A', 'heat', 92], ['A', 'heat', 79],
      ['B', 'vibration', 7.7], ['B', 'heat', 75], ['B', 'vibration', 7],
      ['C', 'heat', 80], ['C', 'vibration', 5.8], ['C', 'heat', 62],
    ] as const;
    return readings.map<Row & { excess: number }>(([group, signal, value], i) => {
      const [limit, unit] = signal === 'heat' ? [80, '°C'] : [7, 'mm/s'];
      const excess = (value - limit) / limit;
      const priority = excess.toLocaleString(locale, { style: 'percent', maximumFractionDigits: 1 });
      return {
        priority,
        id: 'P-' + (101 + i), group, excess, reason: excess > 0 ? signal : null,
        facts: [
          ['reading', number(value) + ' ' + unit],
          ['limit', number(limit) + ' ' + unit],
          ['excess', priority],
        ],
      };
    }).sort((a, b) => b.excess - a.excess);
  }
  if (scenario === 'supply-chain') {
    // Required and expected receipt days in June 2026, linked production orders.
    const purchases = [
      ['A', 4, 7, ['MO-41', 'MO-43']], ['A', 6, null, ['MO-45']],
      ['A', 9, 9, ['MO-46']], ['A', 12, 11, ['MO-47']],
      ['B', 15, 17, ['MO-52']], ['B', 18, 19, ['MO-54', 'MO-55']],
      ['B', 21, 20, ['MO-56']], ['B', 23, 21, ['MO-57']],
    ] as const;
    const date = (day: number) => new Date(Date.UTC(2026, 5, day)).toLocaleDateString(locale, { timeZone: 'UTC' });
    return purchases.map(([group, due, eta, orders], i) => ({
      id: 'PO-' + (201 + i), group,
      reason: eta === null ? 'unknown' : eta > due ? 'late' : null,
      facts: [['due', date(due)], ['eta', eta === null ? '—' : date(eta)], ['orders', orders.join(', ')]],
    }));
  }
  // Listings marked filled. One matching filled offer is expected per listing.
  const listings = [
    ['2024', [false, false]], ['2024', [true, true]], ['2024', [true]],
    ['2025', [true, false]], ['2025', [true]], ['2025', [true, false, false]],
    ['2025', [false, true]],
  ] as const;
  return listings.map(([group, offers], i) => {
    const filled = offers.filter(Boolean).length;
    const facts: Row['facts'] = [['filled', number(filled)]];
    offers.forEach((yes, j) => facts.push([yes ? 'matched' : 'unfilled', 'OF-' + (310 + i * 10 + j)]));
    return { id: 'L-' + (301 + i), group, reason: !filled ? 'missing' : filled > 1 ? 'multiple' : null, facts };
  });
}

export function review(rows: Row[], group: string, reason: string) {
  const scoped = rows.filter(row => !group || row.group === group);
  const flagged = scoped.filter((row): row is Row & { reason: string } => row.reason !== null);
  const bars = [...new Set(rows.map(row => row.reason))].filter(key => key !== null).map(key => {
    const count = flagged.filter(row => row.reason === key).length;
    return { key, count, share: flagged.length ? count / flagged.length : 0 };
  });
  return {
    total: scoped.length, flagged: flagged.length, bars,
    list: flagged.filter(row => !reason || row.reason === reason),
  };
}
