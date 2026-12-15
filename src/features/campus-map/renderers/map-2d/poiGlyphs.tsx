import type { PoiCategory } from '../../core/types/spatial';

export interface PoiGlyphProps {
  readonly category: PoiCategory;
  readonly stroke: string;
}

/**
 * Pure architectural vector glyphs rendered inside SVG POI badges (centered in a 24x24 unit frame
 * translated by -12,-12). Zero emojis; stroke geometry matches lucide-react architectural line weight.
 */
export function PoiVectorGlyph({ category, stroke }: PoiGlyphProps) {
  switch (category) {
    case 'elevator':
      return (
        <g
          transform="translate(-12,-12)"
          fill="none"
          stroke={stroke}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M8 17V7m0 0-3 3m3-3 3 3" />
          <path d="M16 7v10m0 0-3-3m3 3 3-3" />
        </g>
      );
    case 'restroom':
      return (
        <g
          transform="translate(-12,-12)"
          fill="none"
          stroke={stroke}
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="8" cy="6.5" r="2" />
          <path d="M5.5 18v-5.5a2.5 2.5 0 0 1 5 0V18" />
          <circle cx="16.5" cy="6.5" r="2" />
          <path d="M14 18l1-6h3l1 6" />
        </g>
      );
    case 'canteen':
      return (
        <g
          transform="translate(-12,-12)"
          fill="none"
          stroke={stroke}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M7 4v7a2 2 0 0 0 4 0V4" />
          <path d="M9 4v16" />
          <path d="M16 4v16" />
          <path d="M16 4c2.2 1.2 2.5 4.2 2.5 7H16" />
        </g>
      );
    case 'multimedia_lab':
      return (
        <g
          transform="translate(-12,-12)"
          fill="none"
          stroke={stroke}
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3.5" y="4.5" width="17" height="12" rx="2" />
          <path d="M8.5 20h7" />
          <path d="M12 16.5V20" />
          <polygon points="10.5,8.2 15.2,10.5 10.5,12.8" fill={stroke} stroke="none" />
        </g>
      );
    case 'library':
      return (
        <g
          transform="translate(-12,-12)"
          fill="none"
          stroke={stroke}
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H12v15.5H6.5A2.5 2.5 0 0 0 4 21z" />
          <path d="M20 6.5A2.5 2.5 0 0 0 17.5 4H12v15.5h5.5A2.5 2.5 0 0 1 20 21z" />
        </g>
      );
    case 'open_space':
      return (
        <g
          transform="translate(-12,-12)"
          fill="none"
          stroke={stroke}
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 4 6.5 12h4L7 17.5h10L13.5 12h4z" />
          <path d="M12 17.5V21" />
        </g>
      );
    case 'entrance':
    case 'parking_entrance':
      return (
        <g
          transform="translate(-12,-12)"
          fill="none"
          stroke={stroke}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 12h11" />
          <path d="m11.5 7.5 4.5 4.5-4.5 4.5" />
          <path d="M19 5v14" />
        </g>
      );
    case 'event_checkin':
      return (
        <g
          transform="translate(-12,-12)"
          fill="none"
          stroke={stroke}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="4" y="5" width="16" height="14" rx="2" />
          <path d="m8.5 12.2 2.2 2.3 4.8-5" />
        </g>
      );
    default:
      return (
        <circle
          cx="0"
          cy="0"
          r="4"
          fill={stroke}
          aria-hidden="true"
        />
      );
  }
}
