import Link from 'next/link';
import type { T } from '@/lib/i18n';
import { scenarios } from './data';
import styles from './studio.module.css';

export default function StudioLinks({ locale, t }: { locale: string; t: T }) {
  return (
    <div className={styles.links}>
      <h3>{t('studioCase.title')} · {t('studioCase.sample')}</h3>
      <div className="cells">
        {scenarios.map(id => (
          <Link className="cell-link" key={id} href={`/${locale}/cases?case=${id}#studio`}>
            <strong>{t('studioCase.' + id)} →</strong>
            <p>{t(`studioCase.${id}.question`)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
