import { VisionaryHero } from "../components/visionary/VisionaryHero";
import { VisionPillars } from "../components/visionary/VisionPillars";
import { RoadmapTimeline } from "../components/visionary/RoadmapTimeline";
import { AIEvolution } from "../components/visionary/AIEvolution";
import { LongTermVision } from "../components/visionary/LongTermVision";

export function VisionaryPage() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-12 px-4 py-6 sm:space-y-14 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
      <VisionaryHero />
      <VisionPillars />
      <RoadmapTimeline />
      <AIEvolution />
      <LongTermVision />
    </div>
  );
}
