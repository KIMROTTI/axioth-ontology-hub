import { getCatalog } from '@/lib/catalog';

// README에 붙이는 배지: /badge/<slug>.svg. 왼쪽은 사이트 이름, 오른쪽은 접두어와 클래스 수.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const width = (s: string) => Math.round([...s].reduce((w, c) => w + (/[A-Z0-9]/.test(c) ? 7.2 : /[il.,:·'| ]/.test(c) ? 3.6 : 6.2), 0)) + 12;

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug.replace(/\.svg$/, '');
  const cat = await getCatalog();
  const r = cat.bySlug.get(slug);
  const left = 'Axioth Ontology Hub';
  const right = r ? (r.stats ? `${r.prefix} · ${r.stats.classes.toLocaleString('en')} classes` : `${r.prefix} · listed`) : 'not listed';
  const lw = width(left), rw = width(right), w = lw + rw;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="${esc(`${left}: ${right}`)}">
<title>${esc(`${left}: ${right}`)}</title>
<clipPath id="r"><rect width="${w}" height="20" rx="3"/></clipPath>
<g clip-path="url(#r)"><rect width="${lw}" height="20" fill="#24292f"/><rect x="${lw}" width="${rw}" height="20" fill="${r ? '#0a7f4f' : '#8b949e'}"/></g>
<g fill="#fff" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11" text-anchor="middle">
<text x="${lw / 2}" y="14">${esc(left)}</text><text x="${lw + rw / 2}" y="14">${esc(right)}</text></g>
</svg>`;
  return new Response(svg, { status: r ? 200 : 404, headers: { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'public, max-age=86400' } });
}
