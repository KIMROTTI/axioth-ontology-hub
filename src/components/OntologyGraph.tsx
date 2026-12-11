'use client';
// 온톨로지 상세의 클래스 그래프: 뼈대(큰 갈래)로 시작하고, 펼치면 그 아래 클래스를 데이터베이스에서 불러와 붙인다.
// 한 번에 바로 아래 자식 중 자식이 많은 것부터 PAGE개씩 불러온다.
import { useCallback, useRef, useState } from 'react';
import TermGraph, { type TLink, type TNode } from './TermGraph';

const PAGE = 40;
type Item = { iri: string; label: string | null; kids: number; deprecated: boolean };
const localName = (iri: string) => { try { return decodeURIComponent(iri.replace(/^.*[#/]/, '')) || iri; } catch { return iri; } };

export default function OntologyGraph({ slug, nodes: start, links: startLinks, strings }: { slug: string; nodes: TNode[]; links: TLink[]; strings: Record<string, string | undefined> }) {
  const [data, setData] = useState({ nodes: start, links: startLinks });
  // 클래스마다 데이터베이스에서 몇 번째까지 읽었는지.
  const read = useRef(new Map<string, number>());

  const onExpand = useCallback(async (id: string) => {
    const offset = read.current.get(id) || 0;
    const u = `/api/terms/${encodeURIComponent(slug)}/tree?kind=class&parent=${encodeURIComponent(id)}&order=kids&limit=${PAGE}&offset=${offset}`;
    const got = await fetch(u).then((r) => (r.ok ? (r.json() as Promise<{ total: number; items: Item[] }>) : null)).catch(() => null);
    if (!got) return;
    read.current.set(id, offset + got.items.length);
    const done = offset + got.items.length >= got.total || !got.items.length;
    setData((d) => {
      const have = new Set(d.nodes.map((n) => n.id));
      const linked = new Set(d.links.filter((l) => l.kind === 'sub' && l.t === id).map((l) => l.s));
      const nodes = [...d.nodes], links = [...d.links];
      for (const x of got.items) {
        if (x.deprecated) continue;
        if (!have.has(x.iri)) { nodes.push({ id: x.iri, label: x.label || localName(x.iri), lang: 'en', comment: null, own: true, more: x.kids || undefined }); have.add(x.iri); }
        if (!linked.has(x.iri)) { links.push({ s: x.iri, t: id, kind: 'sub', label: 'subClassOf' }); linked.add(x.iri); }
      }
      // 부모에 남은, 아직 불러오지 않은 자식 수.
      const left = done ? 0 : Math.max(0, got.total - linked.size);
      return { nodes: nodes.map((n) => (n.id === id ? { ...n, more: left || undefined } : n)), links };
    });
  }, [slug]);

  return <TermGraph nodes={data.nodes} links={data.links} strings={strings} onExpand={onExpand} boxLimit={16} />;
}
