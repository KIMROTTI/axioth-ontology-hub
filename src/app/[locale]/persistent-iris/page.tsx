import { TextPage, textPageMeta } from '@/components/TextPage';

type Props = { params: Promise<{ locale: string }> };
export const generateMetadata = ({ params }: Props) => textPageMeta('persistent-iris', params);
export default function Page({ params }: Props) {
  return <TextPage name="persistent-iris" params={params} />;
}
