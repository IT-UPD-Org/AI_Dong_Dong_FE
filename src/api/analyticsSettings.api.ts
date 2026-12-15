import { apiClient } from './client';

/** Model tier used by teacher analytics: Instant (L1), Standard (L2) or Detailed (L3). */
export type AnalyticsModelType = 'instant' | 'standard' | 'detailed';

/** One tier per mode. The backend defaults both to `standard`. */
export interface TeacherAnalyticsSettings {
  conversation_model_type: AnalyticsModelType;
  narrative_model_type: AnalyticsModelType;
}

const ENDPOINT = '/api/admin/settings/teacher-analytics';

export const analyticsSettingsApi = {
  get(): Promise<TeacherAnalyticsSettings> {
    return apiClient<TeacherAnalyticsSettings>(ENDPOINT);
  },

  update(settings: TeacherAnalyticsSettings): Promise<TeacherAnalyticsSettings> {
    return apiClient<TeacherAnalyticsSettings>(ENDPOINT, {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  },
};
