import { apiClient } from './client';
import type { PageResponse } from './pagination';
import { streamSse, streamSseGet, type SseEvent } from './sse';
import { cachedRequest, invalidateCachePrefix } from '../lib/requestCache';
import { snowflakeDate } from '../lib/snowflake';
import type {
  AgentLevel,
  BEMessage,
  BEToolCall,
  ChatMessage,
  ChatStreamChunk,
  Conversation,
  ConversationDetail,
  ConversationSummary,
  ModelTypeEnum,
  SendMessagePayload,
} from './types';
import type { ReplyStep } from '../lib/groupMessages';
import {
  SEND_CAMPUS_CAPABILITIES_TO_BE,
  buildCampusMapCapabilitiesPayload,
} from '../features/campus-map/config/campusCapabilities';
import type { ChatUIBlock } from '../features/campus-map/types/chatMap';

export function mapLevelToModelType(level?: AgentLevel): ModelTypeEnum {
  switch (level) {
    case 'L1':
      return 'instant';
    case 'L3':
      return 'detailed';
    case 'L2':
    default:
      return 'standard';
  }
}

export const HIDDEN_REPLY_NOTICE = 'Câu trả lời này đã bị ẩn vì vi phạm quy định sử dụng.';
const VIOLATION_FALLBACK = 'Tin nhắn của bạn không được gửi vì vi phạm quy định sử dụng.';

export function convertBEMessageToChatMessage(msg: BEMessage): ChatMessage {
  if (msg.type === 'agent' && msg.hidden) {
    return {
      id: String(msg.id),
      role: 'assistant',
      content: HIDDEN_REPLY_NOTICE,
      status: 'completed',
      hidden: true,
    };
  }
  if (msg.type === 'agent') {
    const id = String(msg.id);
    return {
      id,
      role: 'assistant',
      content: msg.content || '',
      createdAt: snowflakeDate(id)?.toISOString(),
      status: msg.complete ? (msg.reply_outcome ?? 'completed') : 'generating',
      toolCalls: msg.tool_calls,
      ui_blocks: msg.ui_blocks,
    };
  }
  if (msg.type === 'user') {
    return {
      id: String(msg.id),
      role: 'user',
      content: msg.content,
      status: 'idle',
      files: msg.files?.map(String),
    };
  }
  return { id: crypto.randomUUID(), role: 'system', content: msg.content, status: 'idle' };
}

export function toConversation(c: ConversationSummary): Conversation {
  return {
    id: String(c.id),
    title: c.title || 'Cuộc trò chuyện mới',
    disabled: c.disabled,
    asyncStatus: c.async_status,
  };
}

/** Payload of the backend's `content`, `tool_calls`, and optional `ui_blocks` stream events. */
interface StreamPayload {
  type: 'content' | 'tool_calls' | 'ui_blocks';
  id: string;
  message_id: string;
  content?: string;
  tool_calls?: BEToolCall[];
  ui_blocks?: ChatUIBlock[];
}

export const chatApi = {
  /** The current user's own conversations. Admins list everyone's with `adminApi.getAllChats`. */
  getConversations(page = 1): Promise<PageResponse<Conversation>> {
    return cachedRequest(`chats:list:${page}`, async () => {
      const data = await apiClient<PageResponse<ConversationSummary>>(`/api/chats?page=${page}`);
      return { ...data, items: data.items.map(toConversation) };
    });
  },

  getConversation(conversationId: string): Promise<ConversationDetail> {
    return apiClient<ConversationDetail>(`/api/chats/${conversationId}`);
  },

  /** Stop the running reply; the partial reply is kept. 409 when nothing is running. */
  stopReply(conversationId: string): Promise<void> {
    return apiClient<void>(`/api/chats/${conversationId}/stop`, { method: 'POST' });
  },

  /** Delete a conversation, stopping its reply first if one is running. */
  async deleteConversation(conversationId: string): Promise<void> {
    await apiClient<void>(`/api/chats/${conversationId}`, { method: 'DELETE' });
    invalidateCachePrefix('chats:');
  },

  /** Update a conversation title. Used to fix legacy "New Conversation" entries. */
  async patchTitle(conversationId: string, title: string): Promise<void> {
    await apiClient<void>(`/api/chats/${conversationId}/title`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    });
    invalidateCachePrefix('chats:');
  },

  /**
   * Follow a queued or running reply from its start (`GET /resume`).
   * ChatPage calls it when the chat is opened with `async_status` other than `none`.
   */
  resumeReply(
    conversationId: string,
    onChunk: (chunk: ChatStreamChunk) => void,
    onFinish: (completeMessage: ChatMessage) => void,
    onError?: (error: Error) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    return readReply(streamSseGet(`/api/chats/${conversationId}/resume`, signal), onChunk, onFinish, onError);
  },

  /**
   * Send a message and stream the reply.
   *
   * Without a conversation id this creates one (`POST /api/chats/create`), otherwise it
   * appends to the existing conversation (`POST /api/chats/{id}/send`).
   */
  async streamMessage(
    payload: SendMessagePayload,
    onChunk: (chunk: ChatStreamChunk) => void,
    onFinish: (completeMessage: ChatMessage) => void,
    onError?: (error: Error) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    if (payload.editMessageId && !payload.conversationId) {
      throw new Error('Editing a message requires a saved conversation.');
    }
    const endpoint = payload.editMessageId
      ? `/api/chats/${payload.conversationId}/edit`
      : payload.conversationId ? `/api/chats/${payload.conversationId}/send` : '/api/chats/create';
    const body = JSON.stringify({
      content: payload.message,
      model_type: payload.modelType || mapLevelToModelType(payload.modelLevel),
      ...(payload.editMessageId ? { id: payload.editMessageId } : { files: payload.attachmentIds ?? [] }),
      ...(SEND_CAMPUS_CAPABILITIES_TO_BE
        ? { campus_map_capabilities: buildCampusMapCapabilitiesPayload() }
        : {}),
    });
    return readReply(streamSse(endpoint, body, signal), onChunk, onFinish, onError, Boolean(payload.editMessageId));
  },
};

/**
 * Turn a reply's SSE events into chunk/finish callbacks.
 *
 * Terminal events: `error` (agent failed), `stopped` (user stopped it; the
 * partial reply is kept), `violation` (moderation rejected the message; it
 * was not saved) and `run_in_progress` (another reply is already
 * running; the message was not saved). For `run_in_progress` the caller is
 * told via `runInProgress` and decides whether to call `resumeReply`; it is
 * never resumed automatically.
 */
async function readReply(
  events: AsyncGenerator<SseEvent>,
  onChunk: (chunk: ChatStreamChunk) => void,
  onFinish: (completeMessage: ChatMessage) => void,
  onError?: (error: Error) => void,
  edit = false,
): Promise<void> {
  let fullText = '';
  let assistantId: string | undefined;
  let toolCalls: BEToolCall[] = [];
  let uiBlocks: ChatUIBlock[] = [];
  // One entry per assistant message (tool round), in order, so the live view groups like the saved one.
  const steps: ReplyStep[] = [];
  const stepFor = (messageId: string | undefined): ReplyStep => {
    const id = messageId ?? 'pending';
    let step = steps.find((s) => s.id === id);
    if (!step) {
      step = { id, content: '', toolCalls: [] };
      steps.push(step);
    }
    return step;
  };
  let stopped = false;
  let hidden = false;

  try {
    onChunk({ status: 'thinking' });

    for await (const evt of events) {
      if (evt.event === 'conversation_created') {
        const data = evt.data as { id: string; title: string };
        onChunk({ conversationId: String(data.id), title: data.title });
        continue;
      }
      if (evt.event === 'user_message_id') {
        const data = evt.data as { id: string | number };
        onChunk({ userMessageId: String(data.id) });
        continue;
      }
      if (evt.event === 'run_in_progress') {
        onChunk({ status: 'idle', runInProgress: true });
        return;
      }
      if (evt.event === 'violation') {
        const detail = (evt.data as { detail?: string } | null)?.detail;
        onChunk({ status: 'idle', violation: detail || VIOLATION_FALLBACK });
        return;
      }
      if (evt.event === 'output_violation') {
        hidden = true;
        continue;
      }
      if (evt.event === 'stopped') {
        stopped = true;
        continue;
      }
      if (evt.event === 'error') {
        const detail = (evt.data as { detail?: string } | null)?.detail;
        throw new Error(edit
          ? 'Không thể tạo lại câu trả lời hoặc đồng bộ lịch sử. Nội dung sửa có thể đã được lưu; hãy kiểm tra lịch sử bên dưới và thử lại.'
          : detail || 'Trợ lý không thể trả lời. Vui lòng thử lại.');
      }

      const data = evt.data as StreamPayload;
      if (data?.message_id) assistantId = String(data.message_id);

      if (evt.event === 'content' && data.content) {
        fullText += data.content;
        stepFor(assistantId).content += data.content;
        onChunk({ delta: data.content, status: 'generating', messageId: assistantId, steps: steps.map((s) => ({ ...s })) });
      } else if (evt.event === 'tool_calls' && data.tool_calls) {
        toolCalls = [...toolCalls, ...data.tool_calls];
        stepFor(assistantId).toolCalls = data.tool_calls;
        onChunk({ status: 'searching', toolCalls, messageId: assistantId, steps: steps.map((s) => ({ ...s })) });
      } else if (evt.event === 'ui_blocks' && Array.isArray(data.ui_blocks)) {
        uiBlocks = [...uiBlocks, ...data.ui_blocks];
        onChunk({ ui_blocks: uiBlocks, messageId: assistantId });
      }
    }

    const finalId = assistantId || crypto.randomUUID();
    onFinish({
      id: finalId,
      role: 'assistant',
      content: hidden ? HIDDEN_REPLY_NOTICE : fullText,
      createdAt: (assistantId ? snowflakeDate(assistantId)?.toISOString() : undefined) ?? new Date().toISOString(),
      status: stopped ? 'stopped' : 'completed',
      toolCalls: hidden || !toolCalls.length ? undefined : toolCalls,
      hidden: hidden || undefined,
      steps: hidden || steps.length < 2 ? undefined : steps,
      ui_blocks: hidden || !uiBlocks.length ? undefined : uiBlocks,
    });
  } catch (err) {
    const error = err as Error;
    if (error.name === 'AbortError') return;
    onChunk({ status: 'error', error: error.message });
    onError?.(error);
  }
}
