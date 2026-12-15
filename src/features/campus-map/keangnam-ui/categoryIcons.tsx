import type { LucideIcon } from 'lucide-react';
import {
  ArrowUpDown,
  BookOpen,
  Building,
  Car,
  DoorOpen,
  HelpCircle,
  Landmark,
  MonitorPlay,
  ShieldAlert,
  Trees,
  Users,
  UtensilsCrossed,
  Wrench,
} from 'lucide-react';
import type { RoomCategory } from './types';

export const CATEGORY_ICON_MAP: Record<RoomCategory, LucideIcon> = {
  classroom: DoorOpen,
  unspecified: DoorOpen,
  hall: Landmark,
  library: BookOpen,
  multimedia_lab: MonitorPlay,
  canteen: UtensilsCrossed,
  restroom: Users,
  elevator: ArrowUpDown,
  open_space: Trees,
  entrance: Car,
  core: Building,
  service: Wrench,
  unknown: HelpCircle,
};

export function getCategoryIcon(category: RoomCategory): LucideIcon {
  return CATEGORY_ICON_MAP[category] ?? ShieldAlert;
}
