import Link from 'next/link';
import type { T } from '@/lib/i18n';

const groups = [
  ['design', [
    ['make/flow', 'fw.title', 'flow', 'M5 4h6v6H5z M14 14h6v6h-6z M8 10v7h6 M11 7h6v7'],
    ['make/questions', 'cq.title', 'questions', 'M4 4h16v13H9l-5 4z M10 9a2 2 0 1 1 3 1.7L12 12 M12 14h.01'],
    ['make/from-data', 'dt.title', 'ddl', 'M3 4h18v16H3z M3 9h18 M9 9v11 M3 14h18'],
    ['make/board', 'qb.title', 'board', 'M3 6l2 2 4-4 M12 6h9 M3 13l2 2 4-4 M12 13h9 M12 20h9'],
    ['mcp', 'nav.make.mcp', 'mcp', 'M9 3v5 M15 3v5 M6 8h12v4a6 6 0 0 1-12 0z M12 18v3'],
  ]],
  ['inspect', [
    ['make/check', 'lab.title', 'check', 'M16 10a6 6 0 1 1-12 0 6 6 0 1 1 12 0 M14 15l6 6'],
    ['make/check?tab=query', 'toolbox.query', 'queryNote', 'M2 9h6v6H2z M16 3h6v6h-6z M16 15h6v6h-6z M8 12h4 M16 6h-4v12h4'],
    ['make/check?tab=sparql', 'toolbox.sparql', 'sparqlNote', 'M5 4l14 8-14 8z'],
    ['make/check?tab=convert', 'toolbox.convert', 'convertNote', 'M3 7h17l-4-4 M21 17H4l4 4'],
    ['make/check?local=1', 'toolbox.compare', 'compareNote', 'M3 5h6v14H3z M15 5h6v14h-6z M12 3v18'],
  ]],
] as const;

export default function ToolLinks({ locale, t, compact = false }: { locale: string; t: T; compact?: boolean }) {
  const Heading = compact ? 'b' : 'h2';
  return (
    <div className="tool-links">
      {groups.map(([group, links]) => (
        <div key={group}>
          <Heading className="tool-heading">{t('toolbox.' + group)}</Heading>
          {links.map(([path, title, note, icon]) => (
            <Link className="tool-action" key={path} href={'/' + locale + '/' + path} prefetch={false}>
              <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={icon} /></svg>
              <div><strong>{t(title)}</strong>{!compact && <p>{t('toolbox.' + note)}</p>}</div>
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
            </Link>
          ))}
        </div>
      ))}
    </div>
  );
}
