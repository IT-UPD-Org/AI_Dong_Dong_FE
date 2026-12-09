import { VisionaryHero } from "../components/visionary/VisionaryHero";
import { VisionPillars } from "../components/visionary/VisionPillars";
import { RoadmapTimeline } from "../components/visionary/RoadmapTimeline";
import { AIEvolution } from "../components/visionary/AIEvolution";
import { ArchitectureDeepDive } from "../components/visionary/ArchitectureDeepDive";
import { LongTermVision } from "../components/visionary/LongTermVision";
import { EvolutionProgressSection } from "../components/visionary/EvolutionProgressSection";

export function VisionaryPage() {
  return (
    <div className="min-h-full w-full overflow-x-clip bg-[#F7F9F2] text-[#202820] transition-colors dark:bg-[#0B0F0C] dark:text-[#EEF3EA]">
      <div className="mx-auto w-full max-w-6xl space-y-9 px-3.5 py-5 sm:space-y-12 sm:px-6 sm:py-8 lg:space-y-14 lg:px-8 lg:py-10">
        {/* Header + MODEL 01 · AI Core */}
        <VisionaryHero />

        {/* Section 01 · Nền tảng trí tuệ + MODEL 02 & MODEL 03 */}
        <VisionPillars />

        {/* Section 02 · Lộ trình phát triển (V1.0 -> V3.0) + Feature Completion Status */}
        <RoadmapTimeline />

        {/* Section 03 · Tiến hóa công nghệ (4 progressive stages) */}
        <AIEvolution />

        {/* Sections 04, 05, 06, 07 · 6 Models Overview + System Architecture + Agentic AI + Multi-Agent Topology */}
        <ArchitectureDeepDive />

        {/* Section 08 · Tầm nhìn dài hạn + University Ecosystem Diagram + MODEL 06 Centerpiece */}
        <LongTermVision />

        {/* Section 09 · 03 · Sự tiến hóa của UAI (Adaptive Evolution Progress Dashboard) */}
        <EvolutionProgressSection idPrefix="visionary-evolution" />
      </div>
    </div>
  );
}
