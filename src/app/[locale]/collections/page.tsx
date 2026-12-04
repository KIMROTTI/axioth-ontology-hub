import { redirect } from 'next/navigation';

// 컬렉션은 활용 사례로 바뀌었다. 예전 주소로 오면 그쪽으로 보낸다.
export default async function Collections({ params }: { params: Promise<{ locale: string }> }) {
  redirect(`/${(await params).locale}/learn/examples`);
}
