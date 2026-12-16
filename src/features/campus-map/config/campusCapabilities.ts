export type CampusId = 'MINH_KHAI' | 'KEANGNAM' | 'TRUNG_KINH';

/** Giá trị `cs` trong thẻ `<Map cs="1|2|3" ... />` → cơ sở tương ứng. */
export const CAMPUS_TAG_CODES = {
  '1': 'TRUNG_KINH',
  '2': 'MINH_KHAI',
  '3': 'KEANGNAM',
} as const satisfies Record<string, CampusId>;

export type CampusTagCode = keyof typeof CAMPUS_TAG_CODES;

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
  KEANGNAM: {
    id: 'KEANGNAM',
    name: 'Cơ sở Keangnam (Tầng 4 Landmark 72)',
    shortName: 'CS Keangnam',
    address: 'Tầng 4, Tòa nhà Keangnam Landmark 72 (Lô E6), Phường Yên Hòa, Hà Nội',
    available: true,
    detailedBuildings: ['keangnam-landmark72'],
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

/**
 * Normalizes any campus identifier or alias (e.g. `'keangnam'`, `'KEANGNAM'`, `'CS3'`,
 * `'minh-khai'`, `'MINH_KHAI'`, `'trung-kinh'`, `'TRUNG_KINH'`) to a canonical `CampusId`.
 */
export function normalizeCampusId(raw?: string | null): CampusId | undefined {
  if (!raw || !raw.trim()) return undefined;
  const compact = raw
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .replace(/[\s-]+/g, '_')
    .toUpperCase();

  if (
    compact === 'MINH_KHAI' ||
    compact === 'MINHKHAI' ||
    compact === 'HUNG_KY' ||
    compact === 'HUNGKY' ||
    compact === 'CHUA_HUNG_KY'
  ) {
    return 'MINH_KHAI';
  }

  if (
    compact === 'KEANGNAM' ||
    compact === 'KEANG_NAM' ||
    compact === 'KEANGNAM_LANDMARK_72' ||
    compact === 'CS3' ||
    compact === 'CO_SO_3' ||
    compact === 'LANDMARK_72' ||
    compact === 'LANDMARK72'
  ) {
    return 'KEANGNAM';
  }

  if (
    compact === 'TRUNG_KINH' ||
    compact === 'TRUNGKINH' ||
    compact === '171_TRUNG_KINH'
  ) {
    return 'TRUNG_KINH';
  }

  return undefined;
}

export function getAvailableCampusIds(): CampusId[] {
  return Object.values(CAMPUS_REGISTRY)
    .filter((c) => c.available)
    .map((c) => c.id);
}

export function isCampusMapAvailable(campusId: string): campusId is CampusId {
  const normalized = normalizeCampusId(campusId);
  return Boolean(normalized && CAMPUS_REGISTRY[normalized]?.available);
}

export function getCampusMeta(campusId: string): CampusCapabilityMeta | undefined {
  const normalized = normalizeCampusId(campusId);
  return normalized ? CAMPUS_REGISTRY[normalized] : undefined;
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
    unavailable_campuses: Object.values(CAMPUS_REGISTRY)
      .filter((c) => !c.available)
      .map((c) => c.id),
    default_campus: DEFAULT_CAMPUS_ID,
  };
}
