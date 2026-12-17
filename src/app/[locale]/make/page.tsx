import ToolLinks from '@/components/ToolLinks';
import { getT, isLocale } from '@/lib/i18n';
import { pageMeta } from '@/lib/site';
import { pageContext } from '@/lib/view';


type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/make', title: t('toolbox.title'), description: t('toolbox.lede') });
}

export default async function Toolbox({ params }: Props) {
  const { locale, t } = await pageContext(params);
  return (
    <div className="wrap toolbox">
      <div className="page-head"><h1>{t('toolbox.title')}</h1><p>{t('toolbox.lede')}</p></div>
      <ToolLinks locale={locale} t={t} />
    </div>
  );
}
