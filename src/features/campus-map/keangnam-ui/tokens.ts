import type {
  AccessStatus,
  RoomCategory,
  ThemeMode,
  VerificationStatus,
} from './types';

export interface CategoryVisualToken {
  readonly fill: string;
  readonly stroke: string;
  readonly hoverFill: string;
  readonly badgeBg: string;
  readonly badgeText: string;
  readonly dot: string;
}

export interface VerificationVisualToken {
  readonly label: string;
  readonly bg: string;
  readonly text: string;
  readonly border: string;
  readonly dot: string;
}

export interface EventOverlayVisualTokens {
  readonly plenaryFill: string;
  readonly plenaryStroke: string;
  readonly parallelFill: string;
  readonly parallelStroke: string;
  readonly checkinFill: string;
  readonly checkinStroke: string;
  readonly badgeBg: string;
  readonly badgeText: string;
  readonly badgeBorder: string;
}

export interface RendererVisualTokens {
  readonly background: string;
  readonly floorFill: string;
  readonly floorStroke: string;
  readonly corridorFill: string;
  readonly wallStroke: string;
  readonly wallExteriorStroke: string;
  readonly wallExtrusionTop: string;
  readonly wallExtrusionSide: string;
  readonly doorStroke: string;
  readonly roomDefaultFill: string;
  readonly roomHoverFill: string;
  readonly roomSelectedFill: string;
  readonly roomSelectedStroke: string;
  readonly roomStroke: string;
  readonly unknownCoreFill: string;
  readonly unknownCoreHatch: string;
  readonly labelPrimary: string;
  readonly labelMuted: string;
  readonly labelHalo: string;
  readonly navigationRoute: string;
  readonly navigationRouteHalo: string;
  readonly navigationStartMarker: string;
  readonly navigationEndMarker: string;
  readonly poiMarkerBg: string;
  readonly poiMarkerBorder: string;
  readonly poiMarkerFg: string;
}

export interface KeangnamThemeTokens {
  readonly mode: ThemeMode;
  readonly brand: {
    readonly primary: string;
    readonly deep: string;
    readonly soft: string;
    readonly softText: string;
    readonly onPrimary: string;
    readonly selected: string;
  };
  readonly surface: {
    readonly canvas: string;
    readonly floor: string;
    readonly panel: string;
    readonly panelSubtle: string;
    readonly border: string;
    readonly borderStrong: string;
  };
  readonly text: {
    readonly primary: string;
    readonly secondary: string;
    readonly muted: string;
  };
  readonly navigation: {
    readonly primary: string;
    readonly soft: string;
    readonly text: string;
  };
  readonly map: RendererVisualTokens;
  readonly categories: Record<RoomCategory, CategoryVisualToken>;
  readonly eventOverlay: EventOverlayVisualTokens;
  readonly verification: Record<VerificationStatus, VerificationVisualToken>;
}

const LIGHT_CATEGORIES: Record<RoomCategory, CategoryVisualToken> = {
  classroom: {
    fill: '#F8FAFC',
    stroke: '#CBD5E1',
    hoverFill: '#ECFDF5',
    badgeBg: '#F1F5F9',
    badgeText: '#334155',
    dot: '#64748B',
  },
  unspecified: {
    fill: '#F8FAFC',
    stroke: '#CBD5E1',
    hoverFill: '#ECFDF5',
    badgeBg: '#F1F5F9',
    badgeText: '#334155',
    dot: '#64748B',
  },
  hall: {
    fill: '#EEF2FF',
    stroke: '#A5B4FC',
    hoverFill: '#E0E7FF',
    badgeBg: '#EEF2FF',
    badgeText: '#3730A3',
    dot: '#4F46E5',
  },
  library: {
    fill: '#D1FAE5',
    stroke: '#34D399',
    hoverFill: '#A7F3D0',
    badgeBg: '#D1FAE5',
    badgeText: '#064E3B',
    dot: '#087F5B',
  },
  multimedia_lab: {
    fill: '#FCE7F3',
    stroke: '#F472B6',
    hoverFill: '#FBCFE8',
    badgeBg: '#FDF2F8',
    badgeText: '#9D174D',
    dot: '#DB2777',
  },
  canteen: {
    fill: '#FEF3C7',
    stroke: '#F59E0B',
    hoverFill: '#FDE68A',
    badgeBg: '#FFFBEB',
    badgeText: '#92400E',
    dot: '#D97706',
  },
  restroom: {
    fill: '#CCFBF1',
    stroke: '#2DD4BF',
    hoverFill: '#99F6E4',
    badgeBg: '#F0FDFA',
    badgeText: '#115E59',
    dot: '#0D9488',
  },
  elevator: {
    fill: '#DBEAFE',
    stroke: '#60A5FA',
    hoverFill: '#BFDBFE',
    badgeBg: '#EFF6FF',
    badgeText: '#1E40AF',
    dot: '#2563EB',
  },
  open_space: {
    fill: '#E0F2FE',
    stroke: '#38BDF8',
    hoverFill: '#BAE6FD',
    badgeBg: '#F0F9FF',
    badgeText: '#075985',
    dot: '#0284C7',
  },
  entrance: {
    fill: '#D1FAE5',
    stroke: '#087F5B',
    hoverFill: '#A7F3D0',
    badgeBg: '#ECFDF5',
    badgeText: '#064E3B',
    dot: '#087F5B',
  },
  core: {
    fill: '#E2E8F0',
    stroke: '#94A3B8',
    hoverFill: '#E2E8F0',
    badgeBg: '#E2E8F0',
    badgeText: '#475569',
    dot: '#64748B',
  },
  service: {
    fill: '#E2E8F0',
    stroke: '#94A3B8',
    hoverFill: '#E2E8F0',
    badgeBg: '#E2E8F0',
    badgeText: '#475569',
    dot: '#64748B',
  },
  unknown: {
    fill: '#E2E8F0',
    stroke: '#94A3B8',
    hoverFill: '#E2E8F0',
    badgeBg: '#E2E8F0',
    badgeText: '#475569',
    dot: '#64748B',
  },
};

const DARK_CATEGORIES: Record<RoomCategory, CategoryVisualToken> = {
  classroom: {
    fill: '#182235',
    stroke: '#475569',
    hoverFill: '#13312B',
    badgeBg: '#1E293B',
    badgeText: '#CBD5E1',
    dot: '#94A3B8',
  },
  unspecified: {
    fill: '#182235',
    stroke: '#475569',
    hoverFill: '#13312B',
    badgeBg: '#1E293B',
    badgeText: '#CBD5E1',
    dot: '#94A3B8',
  },
  hall: {
    fill: '#1E2448',
    stroke: '#818CF8',
    hoverFill: '#283061',
    badgeBg: '#232B52',
    badgeText: '#C7D2FE',
    dot: '#818CF8',
  },
  library: {
    fill: '#0E332A',
    stroke: '#34D399',
    hoverFill: '#13473A',
    badgeBg: '#0B3A2E',
    badgeText: '#A7F3D0',
    dot: '#10B981',
  },
  multimedia_lab: {
    fill: '#3B1D33',
    stroke: '#F472B6',
    hoverFill: '#4C2442',
    badgeBg: '#3D1D35',
    badgeText: '#FBCFE8',
    dot: '#F472B6',
  },
  canteen: {
    fill: '#3A2A14',
    stroke: '#FBBF24',
    hoverFill: '#4C3618',
    badgeBg: '#3D2C15',
    badgeText: '#FDE68A',
    dot: '#FBBF24',
  },
  restroom: {
    fill: '#113336',
    stroke: '#2DD4BF',
    hoverFill: '#16454A',
    badgeBg: '#12383B',
    badgeText: '#99F6E4',
    dot: '#2DD4BF',
  },
  elevator: {
    fill: '#172C4D',
    stroke: '#60A5FA',
    hoverFill: '#1D3963',
    badgeBg: '#172F54',
    badgeText: '#BFDBFE',
    dot: '#60A5FA',
  },
  open_space: {
    fill: '#123147',
    stroke: '#38BDF8',
    hoverFill: '#17405D',
    badgeBg: '#13354D',
    badgeText: '#BAE6FD',
    dot: '#38BDF8',
  },
  entrance: {
    fill: '#0E332A',
    stroke: '#10B981',
    hoverFill: '#13473A',
    badgeBg: '#0B3A2E',
    badgeText: '#A7F3D0',
    dot: '#10B981',
  },
  core: {
    fill: '#1E293B',
    stroke: '#475569',
    hoverFill: '#1E293B',
    badgeBg: '#1E293B',
    badgeText: '#94A3B8',
    dot: '#64748B',
  },
  service: {
    fill: '#1E293B',
    stroke: '#475569',
    hoverFill: '#1E293B',
    badgeBg: '#1E293B',
    badgeText: '#94A3B8',
    dot: '#64748B',
  },
  unknown: {
    fill: '#1E293B',
    stroke: '#475569',
    hoverFill: '#1E293B',
    badgeBg: '#1E293B',
    badgeText: '#94A3B8',
    dot: '#64748B',
  },
};

export const KEANGNAM_THEME_TOKENS: Record<ThemeMode, KeangnamThemeTokens> = {
  light: {
    mode: 'light',
    brand: {
      primary: '#087F5B',
      deep: '#064E3B',
      soft: '#D1FAE5',
      softText: '#064E3B',
      onPrimary: '#FFFFFF',
      selected: '#10B981',
    },
    surface: {
      canvas: '#F8FAFC',
      floor: '#FFFFFF',
      panel: '#FFFFFF',
      panelSubtle: '#F1F5F9',
      border: '#E2E8F0',
      borderStrong: '#CBD5E1',
    },
    text: {
      primary: '#172033',
      secondary: '#334155',
      muted: '#64748B',
    },
    navigation: {
      primary: '#2563EB',
      soft: '#EFF6FF',
      text: '#1D4ED8',
    },
    map: {
      background: '#F8FAFC',
      floorFill: '#FFFFFF',
      floorStroke: '#CBD5E1',
      corridorFill: '#F1F5F9',
      wallStroke: '#CBD5E1',
      wallExteriorStroke: '#64748B',
      wallExtrusionTop: '#E2E8F0',
      wallExtrusionSide: '#CBD5E1',
      doorStroke: '#087F5B',
      roomDefaultFill: '#F8FAFC',
      roomHoverFill: '#ECFDF5',
      roomSelectedFill: '#10B981',
      roomSelectedStroke: '#064E3B',
      roomStroke: '#CBD5E1',
      unknownCoreFill: '#E2E8F0',
      unknownCoreHatch: '#CBD5E1',
      labelPrimary: '#172033',
      labelMuted: '#64748B',
      labelHalo: '#FFFFFF',
      navigationRoute: '#2563EB',
      navigationRouteHalo: '#FFFFFF',
      navigationStartMarker: '#087F5B',
      navigationEndMarker: '#2563EB',
      poiMarkerBg: '#FFFFFF',
      poiMarkerBorder: '#CBD5E1',
      poiMarkerFg: '#172033',
    },
    categories: LIGHT_CATEGORIES,
    eventOverlay: {
      plenaryFill: '#F3E3DE',
      plenaryStroke: '#9A4A3E',
      parallelFill: '#E6EFE0',
      parallelStroke: '#5F7F42',
      checkinFill: '#FCEBD6',
      checkinStroke: '#C26D27',
      badgeBg: '#FEF3E7',
      badgeText: '#9A3412',
      badgeBorder: '#F3C89C',
    },
    verification: {
      confirmed: {
        label: 'Đã xác minh',
        bg: '#D1FAE5',
        text: '#064E3B',
        border: '#A7F3D0',
        dot: '#087F5B',
      },
      'image-derived': {
        label: 'Từ sơ đồ gốc',
        bg: '#EFF6FF',
        text: '#1E40AF',
        border: '#BFDBFE',
        dot: '#2563EB',
      },
      unverified: {
        label: 'Chưa xác minh',
        bg: '#FEF3C7',
        text: '#92400E',
        border: '#FDE68A',
        dot: '#D97706',
      },
    },
  },
  dark: {
    mode: 'dark',
    brand: {
      primary: '#087F5B',
      deep: '#064E3B',
      soft: '#0D3329',
      softText: '#A7F3D0',
      onPrimary: '#FFFFFF',
      selected: '#10B981',
    },
    surface: {
      canvas: '#0B1120',
      floor: '#131C2E',
      panel: '#131C2E',
      panelSubtle: '#1B263B',
      border: '#263248',
      borderStrong: '#475569',
    },
    text: {
      primary: '#F1F5F9',
      secondary: '#CBD5E1',
      muted: '#94A3B8',
    },
    navigation: {
      primary: '#3B82F6',
      soft: '#172847',
      text: '#93C5FD',
    },
    map: {
      background: '#0B1120',
      floorFill: '#131C2E',
      floorStroke: '#334155',
      corridorFill: '#0F172A',
      wallStroke: '#475569',
      wallExteriorStroke: '#64748B',
      wallExtrusionTop: '#334155',
      wallExtrusionSide: '#1E293B',
      doorStroke: '#34D399',
      roomDefaultFill: '#182235',
      roomHoverFill: '#13312B',
      roomSelectedFill: '#10B981',
      roomSelectedStroke: '#6EE7B7',
      roomStroke: '#475569',
      unknownCoreFill: '#1E293B',
      unknownCoreHatch: '#334155',
      labelPrimary: '#F1F5F9',
      labelMuted: '#94A3B8',
      labelHalo: '#0B1120',
      navigationRoute: '#3B82F6',
      navigationRouteHalo: '#0B1120',
      navigationStartMarker: '#10B981',
      navigationEndMarker: '#60A5FA',
      poiMarkerBg: '#131C2E',
      poiMarkerBorder: '#475569',
      poiMarkerFg: '#F1F5F9',
    },
    categories: DARK_CATEGORIES,
    eventOverlay: {
      plenaryFill: '#3F2320',
      plenaryStroke: '#D98A7C',
      parallelFill: '#24351E',
      parallelStroke: '#9CC179',
      checkinFill: '#422B16',
      checkinStroke: '#E89B54',
      badgeBg: '#3A2514',
      badgeText: '#FCD6A7',
      badgeBorder: '#6B4222',
    },
    verification: {
      confirmed: {
        label: 'Đã xác minh',
        bg: '#0D3329',
        text: '#A7F3D0',
        border: '#145341',
        dot: '#10B981',
      },
      'image-derived': {
        label: 'Từ sơ đồ gốc',
        bg: '#172847',
        text: '#BFDBFE',
        border: '#1E3A6E',
        dot: '#3B82F6',
      },
      unverified: {
        label: 'Chưa xác minh',
        bg: '#3B2C12',
        text: '#FDE68A',
        border: '#664B1B',
        dot: '#F59E0B',
      },
    },
  },
};

export const VERIFICATION_STATUS_LABELS: Record<VerificationStatus, string> = {
  confirmed: 'Đã xác minh',
  'image-derived': 'Từ sơ đồ gốc',
  unverified: 'Chưa xác minh',
};

export const ACCESS_STATUS_LABELS: Record<AccessStatus, string> = {
  public: 'Công khai',
  restricted: 'Khu vực hạn chế / kỹ thuật',
  unknown: 'Chưa rõ quyền truy cập',
};

export const ROOM_CATEGORY_LABELS: Record<RoomCategory, string> = {
  classroom: 'Phòng học',
  hall: 'Hội trường / Giảng đường',
  library: 'Thư viện',
  multimedia_lab: 'Phòng Lab Đa phương tiện',
  canteen: 'Căn tin',
  restroom: 'Nhà vệ sinh',
  elevator: 'Thang máy',
  open_space: 'Không gian mở',
  entrance: 'Lối vào / Kết nối bãi xe',
  core: 'Lõi kỹ thuật / Tòa nhà',
  service: 'Khu vực kỹ thuật',
  unknown: 'Khu vực chưa xác định',
  unspecified: 'Phòng chức năng',
};

export function getKeangnamThemeTokens(mode: ThemeMode): KeangnamThemeTokens {
  return KEANGNAM_THEME_TOKENS[mode];
}

export function getCategoryVisualToken(
  category: RoomCategory,
  mode: ThemeMode,
): CategoryVisualToken {
  return KEANGNAM_THEME_TOKENS[mode].categories[category];
}
