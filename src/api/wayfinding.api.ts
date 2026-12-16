import { apiClient } from './client';
import { mapLevelToModelType } from './chat.api';
import type { AgentLevel, WayfindingRoutePayload } from './types';
import {
  resolveLocalWayfindingPayload,
  resolveUaiMapIntent,
} from '../features/campus-map/integrations/uai';

export interface QueryWayfindingInput {
  content: string;
  modelLevel?: AgentLevel;
  defaultStartRoomId?: string;
}

export const wayfindingApi = {
  query(input: QueryWayfindingInput): Promise<WayfindingRoutePayload> {
    const intent = resolveUaiMapIntent(input.content, {
      defaultStartId: input.defaultStartRoomId,
    });
    if (intent.campusId === 'keangnam') {
      const localPayload = resolveLocalWayfindingPayload(input.content, {
        defaultStartId: input.defaultStartRoomId,
      });
      if (localPayload.status !== 'not_wayfinding') {
        return Promise.resolve(localPayload);
      }
    }

    return apiClient<WayfindingRoutePayload>('/api/wayfinding/query', {
      method: 'POST',
      body: JSON.stringify({
        content: input.content,
        model_type: mapLevelToModelType(input.modelLevel),
        ...(input.defaultStartRoomId ? { default_start_room_id: input.defaultStartRoomId } : {}),
      }),
    });
  },
};
