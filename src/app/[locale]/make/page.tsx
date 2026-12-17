import Link from 'next/link';
import { getT, isLocale } from '@/lib/i18n';
import { pageMeta } from '@/lib/site';
import { pageContext } from '@/lib/view';
import './tools.css';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/make', title: t('toolbox.title'), description: t('toolbox.lede') });
}

const tools = [
  ['questions', 'nav.make.questions', 'questions'],
  ['from-data', 'dt.title', 'ddl'],
  ['board', 'qb.title', 'board'],
] as const;

export default async function Toolbox({ params }: Props) {
  const { locale, t } = await pageContext(params);
  const base = '/' + locale + '/make/';
  return (
    <div className="wrap toolbox">
      <div className="page-head"><h1>{t('toolbox.title')}</h1><p>{t('toolbox.lede')}</p></div>
      <div className="toolbox-start">
        <p>{t('toolbox.flow')}</p>
        <Link className="btn" href={base + 'flow'}>{t('nav.make.flow')}</Link>
      </div>
      <div className="toolbox-columns">
        <section>
          <h2>{t('toolbox.design')}</h2>
          {tools.map(([path, title, note]) => (
            <Link className="toolbox-row" key={path} href={base + path}>
              <strong>{t(title)}</strong><span>{t('toolbox.' + note)}</span>
            </Link>
          ))}
        </section>
        <section>
          <h2>{t('toolbox.inspect')}</h2>
          <Link className="toolbox-row" href={base + 'check'}>
            <strong>{t('lab.title')}</strong><span>{t('toolbox.check')}</span>
          </Link>
          <div className="toolbox-tabs">
            {['query', 'convert', 'sparql'].map(tab =>
              <Link className="btn ghost sm" key={tab} href={base + 'check?tab=' + tab}>{t('toolbox.' + tab)}</Link>)}
            <Link className="btn ghost sm" href={base + 'check?local=1'}>{t('toolbox.local')}</Link>
          </div>
          <Link className="toolbox-row" href={'/' + locale + '/mcp'}>
            <strong>{t('nav.make.mcp')}</strong><span>{t('toolbox.mcp')}</span>
          </Link>
        </section>
      </div>
    </div>
  );
}
