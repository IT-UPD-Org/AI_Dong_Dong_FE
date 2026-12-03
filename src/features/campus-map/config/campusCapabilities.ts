export type CampusId = 'MINH_KHAI' | 'TRUNG_KINH';

export interface CampusCapabilityMeta {
  id: CampusId;
  name: string;
  shortName: string;
  address: string;
  available: boolean; // Sau này có Trung Kính chỉ cần đổi false -> true tại đây
  detailedBuildings: string[];
}

export const CAMPUS_REGISTRY: Record<CampusId, CampusCapabilityMeta> = {
  MINH_KHAI: {
    id: 'MINH_KHAI',
    name: 'Cơ sở Minh Khai (Số 4 ngõ Chùa Hưng Ký)',
    shortName: 'CS Minh Khai',
    address: 'Số 4 ngõ Chùa Hưng Ký (ngõ 228 Minh Khai), Hà Nội',
    available: true,
    detailedBuildings: ['A'],
  },
  TRUNG_KINH: {
    id: 'TRUNG_KINH',
    name: 'Cơ sở Trung Kính (171 Trung Kính)',
    shortName: 'CS Trung Kính',
    address: '171 phố Trung Kính, Yên Hòa, Hà Nội',
    available: false,
    detailedBuildings: [],
  },
};

export const DEFAULT_CAMPUS_ID: CampusId = 'MINH_KHAI';

export function getAvailableCampusIds(): CampusId[] {
  return (Object.values(CAMPUS_REGISTRY) as CampusCapabilityMeta[])
    .filter((c) => c.available)
    .map((c) => c.id);
}

export function isCampusMapAvailable(campusId: string): campusId is CampusId {
  return Boolean(CAMPUS_REGISTRY[campusId as CampusId]?.available);
}

export function getCampusMeta(campusId: string): CampusCapabilityMeta | undefined {
  return CAMPUS_REGISTRY[campusId as CampusId];
}

/**
 * Helper tạo payload gửi kèm lên BE (sẵn sàng cho BE đọc khi tích hợp).
 * Nếu BE hiện chưa hỗ trợ field này và báo lỗi validation, giữ cờ
 * `SEND_CAMPUS_CAPABILITIES_TO_BE = false` để dễ bật sau.
 */
export const SEND_CAMPUS_CAPABILITIES_TO_BE = false;

export function buildCampusMapCapabilitiesPayload() {
  return {
    available_campuses: getAvailableCampusIds(),
    unavailable_campuses: (Object.values(CAMPUS_REGISTRY) as CampusCapabilityMeta[])
      .filter((c) => !c.available)
      .map((c) => c.id),
    default_campus: DEFAULT_CAMPUS_ID,
  };
}
