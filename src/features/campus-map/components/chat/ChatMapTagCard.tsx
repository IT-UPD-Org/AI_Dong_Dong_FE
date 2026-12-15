import { useMemo } from 'react';
import { resolveMapTagBlock } from '../../utils/mapTag';
import { ChatMapCard } from './ChatMapCard';

interface ChatMapTagCardProps {
  cs: string;
  from: string;
  to: string;
}

/** Thẻ bản đồ do `<Map cs from to />` trong câu trả lời. Dữ liệu sai → không hiển thị gì. */
export function ChatMapTagCard({ cs, from, to }: ChatMapTagCardProps) {
  // Giữ nguyên object giữa các lần stream để ChatMapCard không bị đặt lại trạng thái.
  const block = useMemo(() => resolveMapTagBlock({ cs, from, to }), [cs, from, to]);
  if (!block) return null;
  return <ChatMapCard data={block} />;
}
