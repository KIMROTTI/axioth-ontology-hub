import { TextPage, textPageMeta } from '@/components/TextPage';

// 코딩 에이전트에 MCP 서버(/api/mcp)를 연결하는 안내. 글은 content/pages-mcp.ts에 있다.
type Props = { params: Promise<{ locale: string }> };
export const generateMetadata = ({ params }: Props) => textPageMeta('mcp', params);
export default function Page({ params }: Props) {
  return <TextPage name="mcp" params={params} />;
}
