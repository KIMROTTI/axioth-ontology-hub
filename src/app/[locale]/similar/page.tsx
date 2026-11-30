import type { Metadata } from 'next';
import Finder from '@/components/Finder';
import { getT, isLocale } from '@/lib/i18n';
import { pageContext } from '@/lib/view';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: (await getT(locale))('nav.similar') } : {};
}

export default async function Similar({ params }: Props) {
  const { locale, t } = await pageContext(params);
  const k = ['label', 'placeholder', 'submit', 'loading', 'error', 'tooShort', 'recognized', 'ontologies', 'publications', 'repo', 'shared', 'none', 'sample'] as const;
  const strings = { ...Object.fromEntries(k.map((x) => [x, t(`finder.${x}`)])), sampleText: 'We record sensor observations of air temperature and humidity in buildings, with the device that made each measurement, the time interval, and the provenance of derived datasets.' } as Parameters<typeof Finder>[0]['strings'];
  return (
    <div className="wrap">
      <div className="page-head"><h1>{t('finder.title')}</h1><p>{t('finder.lede')}</p></div>
      <p className="notice">{t('finder.caution')}</p>
      <Finder locale={locale} strings={strings} />
    </div>
  );
}
