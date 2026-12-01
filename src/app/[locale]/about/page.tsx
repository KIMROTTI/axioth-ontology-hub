import { TextPage, textPageMeta } from '@/components/TextPage';

type Props = { params: Promise<{ locale: string }> };
export const generateMetadata = ({ params }: Props) => textPageMeta('about', params);
export default function Page({ params }: Props) {
  return <TextPage name="about" params={params} />;
}
