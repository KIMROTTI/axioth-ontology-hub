import { notFound } from 'next/navigation';
import { getLabels, getT, isLocale } from '@/lib/i18n';
import { pageMeta } from '@/lib/site';
import { cases } from '@/lib/contact.mjs';
import ContactForm from './ContactForm';
import './contact.css';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ case?: string | string[] }>;
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/contact', title: t('contact.title'), description: t('contact.note') });
}

export default async function Contact({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const labels = await getLabels(locale, ['contact.']);
  const value = (await searchParams).case;
  const topic = typeof value === 'string' && cases.includes(value) ? value : '';
  return (
    <div className="wrap contact">
      <div className="page-head">
        <h1>{labels['contact.title']}</h1>
        <p>{labels['contact.note']}</p>
      </div>
      <ContactForm key={topic} initialCase={topic} locale={locale} labels={labels} />
    </div>
  );
}
