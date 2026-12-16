import { KEANGNAM_FLOOR_04_DATASET } from '../campuses/keangnam';
import { getRoomRef, type RoomRef } from '../data';
import { resolveUaiMapIntent } from '../integrations/uai';
import { normalize } from '../maps/search';
import type { ChatMapBlock } from '../types/chatMap';

/**
 * Cờ bật/tắt chế độ Mock Preview bản đồ ở FE khi BE chưa trả về `ui_blocks`.
 * Khi BE đã trả `ui_blocks` thật có `type: "campus_map"`, chỉ cần đổi thành `false`.
 */
export const ENABLE_FE_MOCK_CHAT_MAP = true;

const TRUNG_KINH_KEYWORDS = [
  'trung kinh',
  '171',
  'toa chinh',
  'tru so chinh',
];

const KEANGNAM_KEYWORDS = [
  'keangnam',
  'landmark 72',
  'landmark72',
  'cs3',
  'co so 3',
  'co so lien nganh',
  'asiacall',
  '4mf',
];

/**
 * Unambiguous 2-digit Keangnam Floor 04 room/group codes (`A01..A11`, `A05-1`, `A05-2`,
 * `B01..B12`, `B12A`, `C02..C26`, `D01..D16`, `E01`) — distinct from 3-digit Minh Khai codes (`A101..A607`).
 */
const KEANGNAM_ROOM_CODE_REGEX =
  /\b(a\s*05(?:\s*[-.]?\s*[12])?|[a-e]\s*(?:0[1-9]|1\d|2[0-6])(?:\s*[-.]?\s*a)?)\b/i;

const LANDMARK_ROOM_RULES: Array<{ keywords: string[]; roomId: string }> = [
  { keywords: ['thu vien'], roomId: '63' },
  { keywords: ['hoi truong 2', 'hoi truong lon 2', 'ht2'], roomId: '9' },
  { keywords: ['hoi truong', 'ht1'], roomId: '8' },
  { keywords: ['khoa cong nghe so', 'cong nghe so', 'truyen thong'], roomId: '48' },
  { keywords: ['khoa kien truc', 'kien truc'], roomId: '35' },
  { keywords: ['khoa co dien tu', 'co dien tu'], roomId: '23' },
  { keywords: ['trung tam cntt', 'phong cntt'], roomId: '60' },
  { keywords: ['studio'], roomId: '5' },
  { keywords: ['nghi giang vien'], roomId: '22' },
];

const CAMPUS_OVERVIEW_KEYWORDS: Array<{ keyword: string; buildingId?: string }> = [
  { keyword: 'toa b', buildingId: 'B' },
  { keyword: 'toa d', buildingId: 'D' },
  { keyword: 'nha de xe', buildingId: 'PARKING' },
  { keyword: 'bai gui xe', buildingId: 'PARKING' },
  { keyword: 'so do' },
  { keyword: 'ban do' },
  { keyword: 'mat bang' },
];

function buildRoomPreviewBlock(ref: RoomRef): ChatMapBlock {
  return {
    type: 'campus_map',
    campus_id: 'MINH_KHAI',
    view_mode: 'building',
    building_id: ref.building.building_id,
    floor_level: ref.floor.level,
    room_id: ref.room.room_id,
    show_route: true,
    projection: 'iso',
  };
}

/**
 * Khớp nhanh câu hỏi gần nhất của user để tạo `ChatMapBlock` preview tạm ở FE.
 * Trả về `null` nếu không liên quan đến vị trí/phòng/bản đồ hoặc khi cờ mock tắt.
 */
export function inferMockChatMapBlock(userPrompt?: string | null): ChatMapBlock | null {
  if (!ENABLE_FE_MOCK_CHAT_MAP || !userPrompt?.trim()) return null;

  const q = normalize(userPrompt);
  if (!q) return null;

  // 1. Ưu tiên nhận diện Cơ sở Trung Kính để test UI fallback chưa có bản đồ
  if (TRUNG_KINH_KEYWORDS.some((kw) => q.includes(kw))) {
    return {
      type: 'campus_map',
      campus_id: 'TRUNG_KINH',
      label: 'Cơ sở Trung Kính',
    };
  }

  // 1b. Nhận diện Cơ sở Keangnam (Tầng 4 Landmark 72 / CS3 / AsiaCALL / mã phòng A05, B12A, C26, D10, E01...)
  const mentionsMinhKhaiExplicitly =
    q.includes('minh khai') || q.includes('chua hung ky') || q.includes('hung ky');
  const hasKeangnamKeyword = KEANGNAM_KEYWORDS.some((kw) => q.includes(kw));
  const hasKeangnamCode =
    !mentionsMinhKhaiExplicitly && KEANGNAM_ROOM_CODE_REGEX.test(q);

  if (hasKeangnamKeyword || hasKeangnamCode) {
    const eventOverlayActive =
      q.includes('asiacall') || q.includes('check in') || q.includes('checkin');
    const resolved = resolveUaiMapIntent(userPrompt, {
      activeCampusId: 'keangnam',
      eventOverlayActive,
    });
    if (resolved.campusId === 'keangnam' && resolved.chatMapBlock) {
      return resolved.chatMapBlock;
    }
    if (hasKeangnamKeyword && resolved.intent !== 'not_found') {
      return {
        type: 'campus_map',
        campus_id: 'KEANGNAM',
        view_mode: 'building',
        building_id: KEANGNAM_FLOOR_04_DATASET.building.id,
        floor_level: KEANGNAM_FLOOR_04_DATASET.floor.level,
        room_id: null,
        show_route: false,
        label: `${KEANGNAM_FLOOR_04_DATASET.campus.shortNameVi} · ${KEANGNAM_FLOOR_04_DATASET.floor.labelVi}`,
      };
    }
    return null;
  }

  // 2. Nhận diện địa danh / phòng chức năng nổi bật tại Tòa A (CS Minh Khai)
  for (const rule of LANDMARK_ROOM_RULES) {
    if (rule.keywords.some((kw) => q.includes(kw))) {
      const ref = getRoomRef(rule.roomId);
      if (ref) return buildRoomPreviewBlock(ref);
    }
  }

  // 3. Nhận diện mã phòng Tòa A (ví dụ: A402, 402, 201, 301, 601...)
  const codeMatch = q.match(/\b(?:a\s*)?([1-6]0[1-7])\b/);
  if (codeMatch) {
    const ref = getRoomRef(`A${codeMatch[1]}`);
    if (ref) return buildRoomPreviewBlock(ref);
  }

  // 4. Nhận diện tầng cụ thể của Tòa A (ví dụ: "tầng 4 tòa A")
  const floorMatch = q.match(/\btang\s*([1-6])\b/);
  if (floorMatch && (q.includes('toa a') || q.includes('minh khai'))) {
    return {
      type: 'campus_map',
      campus_id: 'MINH_KHAI',
      view_mode: 'building',
      building_id: 'A',
      floor_level: Number(floorMatch[1]),
      show_route: false,
      projection: 'iso',
    };
  }

  // 5. Nhận diện câu hỏi tổng mặt bằng (Tòa B, Tòa D, Nhà để xe, sơ đồ, bản đồ)
  for (const item of CAMPUS_OVERVIEW_KEYWORDS) {
    if (q.includes(item.keyword)) {
      return {
        type: 'campus_map',
        campus_id: 'MINH_KHAI',
        view_mode: 'campus',
        building_id: item.buildingId ?? null,
        show_route: false,
        projection: 'iso',
      };
    }
  }

  return null;
}
