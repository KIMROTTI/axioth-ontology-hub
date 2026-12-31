// Synthetic source data for the three Studio examples.
export const scenarios = ['manufacturing', 'supply-chain', 'royalties'] as const;
export type Scenario = (typeof scenarios)[number];

const machines = [
  ['P-101', 'A', 7, [4, 4.4, 5.2, 5, 6.1, 7.3, 8.1, 9.8]],
  ['P-204', 'B', 6, [3, 3.6, 4, 4.4, 5.1, 6.6, 6.9, 7.2]],
  ['P-103', 'A', 5, [4.5, 4.2, 4, 4.7, 4.9, 4.2, 4.7, 5.4]],
  ['P-205', 'B', 7, [4, 3, 3.5, 4, 5, 4.2, 5.5, 6]],
  ['P-302', 'C', 6, [3, 2, 2.7, 3, 4, 4.2, 4, 3.9]],
  ['P-301', 'C', 7, [5, 5.5, 4, 3, 4, 4, 3, 3]],
] as const;

const parts = {
  motor: { supplier: 'sejin', arrival: 12 },
  gear: { supplier: 'haram', arrival: 10 },
};
const orders = [
  ['O-162', 'incheon', 'motor', 8],
  ['O-165', 'busan', 'motor', 10],
  ['O-183', 'incheon', 'gear', 9],
  ['O-192', 'busan', 'gear', 11],
  ['O-201', 'incheon', 'motor', 13],
] as const;

const listings = [
  ['L-301', '2024', 12000, [9600]],
  ['L-302', '2024', 7500, []],
  ['L-303', '2025', 15000, [15000, 13500]],
  ['L-304', '2025', 4800, [4800]],
  ['L-305', '2025', 8400, [8400]],
  ['L-306', '2024', 5200, [5200]],
  ['L-307', '2025', 2100, [2100]],
] as const;

const data = {
  manufacturing: machines
    .map(([id, group, limit, values]) => {
      const latest = values[values.length - 1];
      return {
        kind: 'manufacturing' as const,
        id,
        group,
        limit,
        values,
        latest,
        sensor: 'V-' + id.slice(2),
        excess: (latest - limit) / limit,
        flag: latest > limit,
        reason: latest > limit ? 'vibration' : 'normal',
      };
    })
    .sort((a, b) => b.excess - a.excess),
  'supply-chain': orders
    .map(([id, group, part, start]) => {
      const { supplier, arrival } = parts[part];
      const delay = Math.max(0, arrival - start);
      return {
        kind: 'supply-chain' as const,
        id,
        group,
        part,
        start,
        supplier,
        arrival,
        delay,
        flag: delay > 0,
        reason: delay ? 'late' : 'onTime',
      };
    })
    .sort((a, b) => b.delay - a.delay),
  royalties: listings.map(([id, group, amount, offers]) => {
    const difference = offers.length === 1 ? Math.abs(amount - offers[0]) : null;
    const reason = !offers.length ? 'missing' : offers.length > 1 ? 'multiple' : difference ? 'mismatch' : 'match';
    return { kind: 'royalties' as const, id, group, amount, offers, difference, flag: difference !== 0, reason };
  }),
};
export type Row = (typeof data)[Scenario][number];
export function records(scenario: Scenario): readonly Row[] {
  return data[scenario];
}

export function review(rows: readonly Row[], group: string, only: boolean, id: string) {
  const all = rows.filter((row) => !group || row.group === group);
  const flagged = all.filter((row) => row.flag);
  const list = only ? flagged : all;
  const current = list.find((row) => row.id === id) ?? list[0];
  const peers = all.filter((row) =>
    current?.kind === 'supply-chain'
      ? row.kind === 'supply-chain' && row.part === current.part
      : row.group === current?.group,
  );
  return { all, flagged, list, current, peers };
}
