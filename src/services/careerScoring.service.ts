import { DEFAULT_DOMAIN_DIRECTORY } from "../data/careerUniverseData";
import type {
  AcademicProfile,
  CareerDomainAnalysis,
  CareerEdge,
  CareerErrorCode,
  CareerNode,
  CareerOccupationAnalysis,
  CareerSpecializationAnalysis,
  NodeStatus,
  SelectedCareerState,
} from "../types/careerUniverse";

export interface NodeRuntimeState {
  status: NodeStatus;
  errorCode?: CareerErrorCode | null;
  errorMessage?: string | null;
}

export interface CareerGraphInput {
  profile: AcademicProfile | null;
  profileState: NodeRuntimeState;
  domains: Record<string, CareerDomainAnalysis>;
  occupations: Record<string, CareerOccupationAnalysis>;
  specializations: Record<string, CareerSpecializationAnalysis>;
  nodeStates: Record<string, NodeRuntimeState>;
  selectedState: SelectedCareerState;
}

/**
 * Computes evenly distributed angles along a lower arc while preventing
 * rectangular node overlap as the number of children grows.
 */
function distributeArcAngles(count: number, minAngle: number, maxAngle: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [(minAngle + maxAngle) / 2];
  return Array.from({ length: count }, (_, idx) => {
    return minAngle + (idx / (count - 1)) * (maxAngle - minAngle);
  });
}

function createAcademicProfileNode(
  profile: AcademicProfile | null,
  profileState: NodeRuntimeState,
  y: number,
): CareerNode {
  const isCompleted = profileState.status === "completed" && Boolean(profile);
  const majorName = profile?.major?.name;

  return {
    id: "bachelor-root",
    name: majorName || "Academic Profile",
    vietnameseName: majorName ? `Cử nhân ${majorName}` : "Hồ sơ Học tập",
    type: "bachelor",
    layer: 1,
    status: profileState.status,
    x: 0,
    y,
    fitScore: null,
    completionPercentage: isCompleted && profile ? profile.completion_percentage : null,
    confidence: isCompleted && profile ? profile.extraction_confidence : null,
    errorCode: profileState.errorCode ?? profile?.error_code ?? null,
    errorMessage: profileState.errorMessage ?? profile?.error_message ?? null,
    academicProfile: profile,
  };
}

/**
 * Pure radial graph layout builder driven 100% by real Backend/AI state.
 * - Never fabricates fit scores, completion percentages, or GPA.
 * - Strictly enforces Knowledge gate: when Academic Profile is not `completed`,
 *   all Level 2/3/4 exploration nodes are `locked`.
 * - Lazy expansion: Level 3 occupations appear only after a Domain is selected
 *   and analyzed; Level 4 specializations appear only after an Occupation is analyzed.
 */
export function buildCareerTreeGraph(input: CareerGraphInput): {
  nodes: CareerNode[];
  edges: CareerEdge[];
} {
  const {
    profile,
    profileState,
    domains,
    occupations,
    specializations,
    nodeStates,
    selectedState,
  } = input;

  const isProfileReady =
    profileState.status === "completed" &&
    Boolean(profile) &&
    profile?.status === "completed";

  const domainEntries = Object.values(domains);
  const hasDomainSelection = isProfileReady && Boolean(selectedState.domainId);
  const activeDomain =
    hasDomainSelection && selectedState.domainId
      ? domains[selectedState.domainId] ?? null
      : null;

  // -------------------------------------------------------------------------
  // MODE A: OVERVIEW / SKELETON (No domain selected, or profile not ready)
  // -------------------------------------------------------------------------
  if (!activeDomain) {
    const rootNode = createAcademicProfileNode(profile, profileState, 0);
    const nodes: CareerNode[] = [rootNode];
    const edges: CareerEdge[] = [];

    // Use BE-returned domains if available; otherwise show standard domain taxonomy in locked state
    const peripheralItems =
      domainEntries.length > 0
        ? domainEntries.map((d) => ({
            id: d.domain_id,
            name: d.name,
            vietnameseName: d.vietnamese_name,
            icon: d.icon,
            description: d.description,
            analysis: d,
          }))
        : DEFAULT_DOMAIN_DIRECTORY.map((d) => ({
            id: d.id,
            name: d.name,
            vietnameseName: d.vietnameseName,
            icon: d.icon,
            description: d.description,
            analysis: null as CareerDomainAnalysis | null,
          }));

    const radius = 290;
    const total = peripheralItems.length;

    peripheralItems.forEach((item, idx) => {
      const angle = (idx * 2 * Math.PI) / total - Math.PI / 2;
      const x = Math.round(radius * Math.cos(angle));
      const y = Math.round(radius * Math.sin(angle));

      const runtime = nodeStates[item.id];
      const status: NodeStatus = !isProfileReady
        ? "locked"
        : runtime?.status ?? item.analysis?.status ?? "idle";

      const isCompleted = status === "completed" && Boolean(item.analysis);

      nodes.push({
        id: item.id,
        name: item.name,
        vietnameseName: item.vietnameseName,
        type: "domain",
        layer: 2,
        domainId: item.id,
        status,
        icon: item.icon,
        description: item.analysis?.description ?? item.description,
        x,
        y,
        fitScore: isCompleted ? item.analysis!.fit_score : null,
        completionPercentage: null,
        confidence: isCompleted ? item.analysis!.confidence : null,
        errorCode: runtime?.errorCode ?? null,
        errorMessage: runtime?.errorMessage ?? null,
        domainAnalysis: isCompleted ? item.analysis : null,
      });

      edges.push({
        id: `edge-root-${item.id}`,
        source: "bachelor-root",
        target: item.id,
        status,
        progressPercent: isCompleted ? item.analysis!.fit_score : null,
        isSelected: false,
      });
    });

    return { nodes, edges };
  }

  // -------------------------------------------------------------------------
  // MODE B: ACTIVE DOMAIN VIEW (Progressive Level 2 -> Level 3 -> Level 4)
  // -------------------------------------------------------------------------
  const rootNode = createAcademicProfileNode(profile, profileState, -230);
  const nodes: CareerNode[] = [rootNode];
  const edges: CareerEdge[] = [];

  const domainRuntime = nodeStates[activeDomain.domain_id];
  const domainStatus: NodeStatus = domainRuntime?.status ?? activeDomain.status ?? "idle";
  const isDomainCompleted = domainStatus === "completed";

  nodes.push({
    id: activeDomain.domain_id,
    name: activeDomain.name,
    vietnameseName: activeDomain.vietnamese_name,
    type: "domain",
    layer: 2,
    domainId: activeDomain.domain_id,
    status: domainStatus,
    icon: activeDomain.icon,
    description: activeDomain.description,
    x: 0,
    y: 0,
    fitScore: isDomainCompleted ? activeDomain.fit_score : null,
    completionPercentage: null,
    confidence: isDomainCompleted ? activeDomain.confidence : null,
    errorCode: domainRuntime?.errorCode ?? null,
    errorMessage: domainRuntime?.errorMessage ?? null,
    domainAnalysis: isDomainCompleted ? activeDomain : null,
  });

  edges.push({
    id: `edge-root-${activeDomain.domain_id}`,
    source: "bachelor-root",
    target: activeDomain.domain_id,
    status: domainStatus,
    progressPercent: rootNode.completionPercentage,
    isSelected: true,
  });

  // Only expand Level 3 Occupations when Domain has been analyzed & returned potential occupations
  const potentialOccupations = isDomainCompleted ? activeDomain.potential_occupations : [];
  const occCount = potentialOccupations.length;
  const occRadius = occCount > 4 ? 380 : 340;
  const occAngles = distributeArcAngles(
    occCount,
    occCount <= 2 ? Math.PI * 0.32 : Math.PI * 0.14,
    occCount <= 2 ? Math.PI * 0.68 : Math.PI * 0.86,
  );

  potentialOccupations.forEach((occRef, oIdx) => {
    const occAngle = occAngles[oIdx] ?? Math.PI / 2;
    const occX = Math.round(occRadius * Math.cos(occAngle));
    const occY = Math.round(occRadius * Math.sin(occAngle));

    const occAnalysis = occupations[occRef.occupation_id] ?? null;
    const occRuntime = nodeStates[occRef.occupation_id];
    const occStatus: NodeStatus =
      occRuntime?.status ?? occAnalysis?.status ?? occRef.status ?? "idle";
    const isOccCompleted = occStatus === "completed" && Boolean(occAnalysis);

    const isOccSelected = selectedState.occupationId === occRef.occupation_id;
    const isChildSelected =
      Boolean(selectedState.specializationId) &&
      Boolean(
        occAnalysis?.potential_specializations?.some(
          (s) => s.specialization_id === selectedState.specializationId,
        ),
      );

    nodes.push({
      id: occRef.occupation_id,
      name: occAnalysis?.name ?? occRef.name,
      vietnameseName: occAnalysis?.vietnamese_name ?? occRef.vietnamese_name,
      type: "occupation",
      layer: 3,
      domainId: activeDomain.domain_id,
      status: occStatus,
      description: occAnalysis?.description,
      x: occX,
      y: occY,
      fitScore: isOccCompleted ? occAnalysis!.fit_score : null,
      completionPercentage: null,
      confidence: isOccCompleted ? occAnalysis!.confidence : null,
      errorCode: occRuntime?.errorCode ?? null,
      errorMessage: occRuntime?.errorMessage ?? null,
      occupationAnalysis: isOccCompleted ? occAnalysis : null,
    });

    edges.push({
      id: `edge-${activeDomain.domain_id}-${occRef.occupation_id}`,
      source: activeDomain.domain_id,
      target: occRef.occupation_id,
      status: occStatus,
      progressPercent: isOccCompleted ? occAnalysis!.fit_score : null,
      isSelected: isOccSelected || isChildSelected,
    });

    // Only expand Level 4 Specializations for an Occupation that has been analyzed
    if (isOccCompleted && occAnalysis && occAnalysis.potential_specializations.length > 0) {
      const specs = occAnalysis.potential_specializations;
      const specCount = specs.length;
      const specRadius = occRadius + 230;
      const halfSpread = Math.min(0.32, Math.max(0.14, (specCount - 1) * 0.11));
      const specAngles =
        specCount === 1
          ? [occAngle]
          : distributeArcAngles(specCount, occAngle - halfSpread, occAngle + halfSpread);

      specs.forEach((specRef, sIdx) => {
        const specAngle = specAngles[sIdx] ?? occAngle;
        const specX = Math.round(specRadius * Math.cos(specAngle));
        const specY = Math.round(specRadius * Math.sin(specAngle));

        const specAnalysis = specializations[specRef.specialization_id] ?? null;
        const specRuntime = nodeStates[specRef.specialization_id];
        const specStatus: NodeStatus =
          specRuntime?.status ?? specAnalysis?.status ?? specRef.status ?? "idle";
        const isSpecCompleted = specStatus === "completed" && Boolean(specAnalysis);

        nodes.push({
          id: specRef.specialization_id,
          name: specAnalysis?.name ?? specRef.name,
          vietnameseName: specAnalysis?.vietnamese_name ?? specRef.vietnamese_name,
          type: "specialization",
          layer: 4,
          domainId: activeDomain.domain_id,
          occupationId: occRef.occupation_id,
          status: specStatus,
          description: specAnalysis?.description,
          x: specX,
          y: specY,
          fitScore: isSpecCompleted ? specAnalysis!.fit_score : null,
          completionPercentage: null,
          confidence: isSpecCompleted ? specAnalysis!.confidence : null,
          errorCode: specRuntime?.errorCode ?? null,
          errorMessage: specRuntime?.errorMessage ?? null,
          specializationAnalysis: isSpecCompleted ? specAnalysis : null,
        });

        edges.push({
          id: `edge-${occRef.occupation_id}-${specRef.specialization_id}`,
          source: occRef.occupation_id,
          target: specRef.specialization_id,
          status: specStatus,
          progressPercent: isSpecCompleted ? specAnalysis!.fit_score : null,
          isSelected: selectedState.specializationId === specRef.specialization_id,
        });
      });
    }
  });

  return { nodes, edges };
}
