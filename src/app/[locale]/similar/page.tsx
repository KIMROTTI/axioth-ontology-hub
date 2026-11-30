import { redirect } from 'next/navigation';

// 유사 자료 찾기는 온톨로지 검색에 합쳐졌다. 예전 주소로 오면 목록으로 보낸다.
export default async function Similar({ params }: { params: Promise<{ locale: string }> }) {
  redirect(`/${(await params).locale}/ontologies`);
}
