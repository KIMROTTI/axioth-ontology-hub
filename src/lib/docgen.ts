// 실험실에서 내보내는 온톨로지 문서: 파일 하나로 열리는 HTML. WIDOCO나 pyLODE가 만드는 문서와 비슷한 구성이다.
// 용어마다 지역 이름으로 앵커를 달아, 영구 IRI가 용어 주소를 이 문서의 #지역이름 으로 넘겨줄 수 있게 한다.

type T = { iri: string; label: string; labels: Record<string, string>; comment: string | null; deprecated?: boolean; parents: string[]; kind?: string; domain?: string[]; range?: string[] };
type H = { ontologyIri?: string | null; title?: string | null; description?: string | null; versionIri?: string | null; versionInfo?: string | null; modified?: string | null; license?: string | null; imports?: string[] } | null;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const local = (iri: string) => iri.replace(/^.*[#/]/, '') || iri;

export function buildDoc(classes: T[], properties: T[], header: H, ownNs: string, prefixes: Record<string, string>, date: string): string {
  const own = <X extends T>(xs: X[]) => xs.filter((x) => x.iri.startsWith(ownNs)).sort((a, b) => a.label.localeCompare(b.label));
  const cls = own(classes), props = own(properties);
  const ownSet = new Set([...cls, ...props].map((x) => x.iri));
  const byIri = new Map([...classes, ...properties].map((x) => [x.iri, x]));
  const prefixOf = Object.entries(prefixes).sort((a, b) => b[1].length - a[1].length);
  const curie = (iri: string) => { const p = prefixOf.find(([, ns]) => ns && iri.startsWith(ns)); return p ? `${p[0]}:${iri.slice(p[1].length)}` : iri; };
  const ref = (iri: string) => ownSet.has(iri) ? `<a href="#${esc(local(iri))}">${esc(byIri.get(iri)?.label || local(iri))}</a>` : `<a href="${esc(iri)}"><code>${esc(curie(iri))}</code></a>`;
  const list = (iris: string[] | undefined) => (iris?.length ? iris.map(ref).join(', ') : '<span class="none">—</span>');
  const children = new Map<string, string[]>();
  for (const c of classes) for (const p of c.parents) { if (!children.has(p)) children.set(p, []); children.get(p)!.push(c.iri); }
  const title = header?.title || local(header?.ontologyIri || ownNs);
  const row = (k: string, v: string | null | undefined) => (v ? `<tr><th>${k}</th><td>${v}</td></tr>` : '');
  const termBlock = (x: T, kind: 'class' | 'property') => `
<section class="term" id="${esc(local(x.iri))}">
  <h3>${esc(x.label)} <span class="kind">${kind === 'class' ? 'Class' : esc(x.kind ? `${x.kind[0].toUpperCase()}${x.kind.slice(1)} property` : 'Property')}</span>${x.deprecated ? ' <span class="dep">deprecated</span>' : ''}</h3>
  <p class="iri"><code>${esc(x.iri)}</code></p>
  ${x.comment ? `<p>${esc(x.comment)}</p>` : '<p class="none">No definition.</p>'}
  <table>${kind === 'class'
    ? `${row('Subclass of', x.parents.length ? list(x.parents) : '')}${row('Superclass of', children.get(x.iri)?.length ? list(children.get(x.iri)) : '')}${row('In domain of', props.filter((p) => p.domain?.includes(x.iri)).map((p) => ref(p.iri)).join(', '))}${row('In range of', props.filter((p) => p.range?.includes(x.iri)).map((p) => ref(p.iri)).join(', '))}`
    : `${row('Domain', list(x.domain))}${row('Range', list(x.range))}${row('Subproperty of', x.parents.length ? list(x.parents) : '')}`}
  </table>
</section>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
:root { --fg: #111; --fg2: #555; --line: #e3e3e3; --bg2: #f6f6f6; --accent: #0b62d6; }
@media (prefers-color-scheme: dark) { :root { --fg: #eee; --fg2: #aaa; --line: #333; --bg2: #1b1b1b; --accent: #6aa7ff; } body { background: #0f0f0f; } }
body { margin: 0; font: 16px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--fg); }
main { max-width: 860px; margin: 0 auto; padding: 40px 20px 80px; }
h1 { font-size: 2rem; line-height: 1.2; margin: 0 0 8px; } h2 { margin: 48px 0 8px; padding-top: 16px; border-top: 1px solid var(--line); }
h3 { margin: 0 0 2px; font-size: 1.1rem; } a { color: var(--accent); } code { font-size: 0.85em; }
.kind { font-size: 0.75rem; font-weight: 500; color: var(--fg2); border: 1px solid var(--line); border-radius: 999px; padding: 1px 8px; vertical-align: middle; }
.dep { font-size: 0.75rem; color: #b35c00; } .iri { margin: 0 0 6px; color: var(--fg2); word-break: break-all; } .none { color: var(--fg2); }
table { border-collapse: collapse; margin: 6px 0 0; font-size: 0.9rem; } th { text-align: left; color: var(--fg2); font-weight: 500; padding: 3px 16px 3px 0; vertical-align: top; white-space: nowrap; } td { padding: 3px 0; }
.meta th { width: 9em; } .term { padding: 18px 0; border-bottom: 1px solid var(--line); scroll-margin-top: 12px; }
.toc { columns: 3 180px; padding: 0; list-style: none; font-size: 0.9rem; } .toc li { break-inside: avoid; }
footer { margin-top: 48px; font-size: 0.8rem; color: var(--fg2); }
</style>
</head>
<body>
<main>
<h1>${esc(title)}</h1>
${header?.description ? `<p>${esc(header.description)}</p>` : ''}
<table class="meta">
${row('Ontology IRI', header?.ontologyIri ? `<code>${esc(header.ontologyIri)}</code>` : '')}
${row('Version IRI', header?.versionIri ? `<code>${esc(header.versionIri)}</code>` : '')}
${row('Version', header?.versionInfo ? esc(header.versionInfo) : '')}
${row('Modified', header?.modified ? esc(header.modified) : '')}
${row('Licence', header?.license ? (/^https?:/.test(header.license) ? `<a href="${esc(header.license)}">${esc(header.license)}</a>` : esc(header.license)) : '')}
${row('Imports', header?.imports?.length ? header.imports.map((i) => `<a href="${esc(i)}"><code>${esc(i)}</code></a>`).join('<br>') : '')}
${row('Namespace', `<code>${esc(ownNs)}</code>`)}
${row('Terms', `${cls.length} classes, ${props.length} properties`)}
</table>
<h2>Classes</h2>
<ul class="toc">${cls.map((x) => `<li><a href="#${esc(local(x.iri))}">${esc(x.label)}</a></li>`).join('')}</ul>
<h2>Properties</h2>
<ul class="toc">${props.map((x) => `<li><a href="#${esc(local(x.iri))}">${esc(x.label)}</a></li>`).join('')}</ul>
<h2>Class details</h2>
${cls.map((x) => termBlock(x, 'class')).join('')}
<h2>Property details</h2>
${props.map((x) => termBlock(x, 'property')).join('')}
<footer>Generated on ${esc(date)} with the lab of Axioth Ontology Hub from the file as written, without reasoning.</footer>
</main>
</body>
</html>
`;
}
