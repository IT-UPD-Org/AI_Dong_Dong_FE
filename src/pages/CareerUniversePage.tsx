import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { RadialCanvas } from "../components/career/RadialCanvas";
import { CareerRightPanel } from "../components/career/CareerRightPanel";
import { NodeDetailModal } from "../components/career/NodeDetailModal";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import type {
  AcademicProfile,
  CareerDomainAnalysis,
  CareerNode,
  CareerOccupationAnalysis,
  CareerSpecializationAnalysis,
  SelectedCareerState,
} from "../types/careerUniverse";
import {
  KNOWLEDGE_NOT_AVAILABLE_MESSAGE_EN,
  KNOWLEDGE_NOT_AVAILABLE_MESSAGE_VI,
} from "../types/careerUniverse";
import {
  buildCareerTreeGraph,
  type NodeRuntimeState,
} from "../services/careerScoring.service";
import {
  careerApiService,
  clearUserCareerState,
  formatCareerErrorMessage,
  readUserCareerState,
  saveUserCareerState,
} from "../services/careerApi.service";

export function CareerUniversePage() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const userId = user?.id ?? null;

  // Responsive breakpoint (lg = 1024px)
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window === "undefined" ? true : window.innerWidth >= 1024,
  );
  const [isRightPanelOpen, setIsRightPanelOpen] = useState<boolean>(() =>
    typeof window === "undefined" ? true : window.innerWidth >= 1024,
  );

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia("(min-width: 1024px)");
    const handleChange = (e: MediaQueryListEvent) => {
      setIsDesktop(e.matches);
      setIsRightPanelOpen(e.matches);
    };
    mql.addEventListener("change", handleChange);
    return () => mql.removeEventListener("change", handleChange);
  }, []);

  // Selected Career Hierarchy State
  const [selectedState, setSelectedState] = useState<SelectedCareerState>({
    facultyId: "cns-tt",
    majorId: "cntt",
    domainId: null,
    occupationId: null,
    specializationId: null,
  });

  // Progressive AI Data Stores (Strictly populated from Backend API responses)
  const [profile, setProfile] = useState<AcademicProfile | null>(null);
  const [profileState, setProfileState] = useState<NodeRuntimeState>({ status: "idle" });
  const [profileStageMessage, setProfileStageMessage] = useState<string | null>(null);
  const [lastSubmittedDoc, setLastSubmittedDoc] = useState<{ id: string; name: string } | null>(null);

  const [domainsMap, setDomainsMap] = useState<Record<string, CareerDomainAnalysis>>({});
  const [occupationsMap, setOccupationsMap] = useState<Record<string, CareerOccupationAnalysis>>({});
  const [specializationsMap, setSpecializationsMap] = useState<
    Record<string, CareerSpecializationAnalysis>
  >({});

  // Independent runtime state per node (idle | loading | completed | error | locked)
  const [nodeStates, setNodeStates] = useState<Record<string, NodeRuntimeState>>({});

  // Canvas focus & Modal state
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [modalNodeId, setModalNodeId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Track active AbortControllers so navigating away aborts all in-flight AI calls cleanly
  const mountedRef = useRef(true);
  const controllersRef = useRef<Map<string, AbortController>>(new Map());

  const abortAllRequests = useCallback(() => {
    controllersRef.current.forEach((ctrl) => ctrl.abort());
    controllersRef.current.clear();
  }, []);

  const createRequestController = useCallback((key: string): AbortController => {
    const prev = controllersRef.current.get(key);
    if (prev) prev.abort();
    const next = new AbortController();
    controllersRef.current.set(key, next);
    return next;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortAllRequests();
    };
  }, [abortAllRequests]);

  // User-isolated initialization: restore user-scoped cache & sync latest profile from BE
  useEffect(() => {
    abortAllRequests();
    setSelectedNodeId(null);
    setModalNodeId(null);
    setIsModalOpen(false);
    setNodeStates({});
    setSelectedState((prev) => ({
      ...prev,
      domainId: null,
      occupationId: null,
      specializationId: null,
    }));

    const cached = readUserCareerState(userId);
    if (cached && cached.profile) {
      setProfile(cached.profile);
      setProfileState({
        status:
          cached.profile.status === "completed"
            ? "completed"
            : cached.profile.status === "knowledge_not_available"
              ? "locked"
              : "idle",
        errorCode: cached.profile.error_code ?? null,
        errorMessage: cached.profile.error_message ?? null,
      });
      setDomainsMap(cached.domains || {});
      setOccupationsMap(cached.occupations || {});
      setSpecializationsMap(cached.specializations || {});
    } else {
      setProfile(null);
      setProfileState({ status: "idle" });
      setDomainsMap({});
      setOccupationsMap({});
      setSpecializationsMap({});
    }

    if (!userId) return;

    const controller = createRequestController("latest-profile");
    careerApiService
      .getLatestProfile({ signal: controller.signal })
      .then((res) => {
        if (!mountedRef.current || controller.signal.aborted) return;
        if (res.profile) {
          setProfile(res.profile);
          setProfileState({
            status:
              res.profile.status === "completed"
                ? "completed"
                : res.profile.status === "knowledge_not_available"
                  ? "locked"
                  : "idle",
            errorCode: res.profile.error_code ?? null,
            errorMessage: res.profile.error_message ?? null,
          });
          if (res.cached_domains && res.cached_domains.length > 0) {
            const nextDomains: Record<string, CareerDomainAnalysis> = {};
            res.cached_domains.forEach((d) => {
              nextDomains[d.domain_id] = d;
            });
            setDomainsMap(nextDomains);
          }
        }
      })
      .catch(() => {
        // Silent fallback when latest-profile is unavailable
      });
  }, [userId, abortAllRequests, createRequestController]);

  // Persist user-scoped real BE results whenever they update
  useEffect(() => {
    if (!userId || !profile) return;
    saveUserCareerState({
      userId,
      profile,
      domains: domainsMap,
      occupations: occupationsMap,
      specializations: specializationsMap,
    });
  }, [userId, profile, domainsMap, occupationsMap, specializationsMap]);

  // -------------------------------------------------------------------------
  // LEVEL 1: Analyze Academic Profile (with Mandatory Knowledge Gate)
  // -------------------------------------------------------------------------
  const handleAnalyzeDocument = useCallback(
    async (documentId: string, documentName: string, forceRegenerate = false) => {
      setLastSubmittedDoc({ id: documentId, name: documentName });
      setProfileState({ status: "loading" });
      setProfileStageMessage(
        language === "en" ? "Checking official curriculum..." : "Đang đối chiếu CTĐT chính thức...",
      );
      // Synchronize tree: clear previous profile's L2/L3/L4 results
      setDomainsMap({});
      setOccupationsMap({});
      setSpecializationsMap({});
      setNodeStates({});
      setSelectedState((prev) => ({
        ...prev,
        domainId: null,
        occupationId: null,
        specializationId: null,
      }));
      setSelectedNodeId("bachelor-root");

      const controller = createRequestController("level-1-profile");

      try {
        const result = await careerApiService.analyzeAcademicProfile(
          {
            document_id: documentId,
            faculty_hint: selectedState.facultyId,
            major_hint: selectedState.majorId,
            force_regenerate: forceRegenerate,
          },
          {
            signal: controller.signal,
            onJobProgress: (stage) => {
              if (mountedRef.current) setProfileStageMessage(stage);
            },
          },
        );

        if (!mountedRef.current || controller.signal.aborted) return;

        // Mandatory Knowledge Gate: stop immediately if CTĐT is missing
        if (
          result.status === "knowledge_not_available" ||
          result.error_code === "KNOWLEDGE_NOT_AVAILABLE"
        ) {
          const msg =
            result.error_message ||
            (language === "en"
              ? KNOWLEDGE_NOT_AVAILABLE_MESSAGE_EN
              : KNOWLEDGE_NOT_AVAILABLE_MESSAGE_VI);
          setProfile(result);
          setProfileState({
            status: "locked",
            errorCode: "KNOWLEDGE_NOT_AVAILABLE",
            errorMessage: msg,
          });
          setProfileStageMessage(null);
          return;
        }

        if (result.status === "failed") {
          setProfile(result);
          setProfileState({
            status: "error",
            errorCode: result.error_code ?? "TRANSCRIPT_EXTRACTION_FAILED",
            errorMessage:
              result.error_message ||
              (language === "en"
                ? "Could not extract transcript data."
                : "Không thể trích xuất dữ liệu bảng điểm."),
          });
          setProfileStageMessage(null);
          return;
        }

        setProfile(result);
        setProfileState({ status: "completed" });
        setProfileStageMessage(null);

        if (result.faculty?.id || result.major?.id) {
          setSelectedState((prev) => ({
            ...prev,
            facultyId: result.faculty?.id ?? prev.facultyId,
            majorId: result.major?.id ?? prev.majorId,
          }));
        }

        // Fetch high-level Career Domains list (without generating Occupation/Specialization)
        const domainsCtrl = createRequestController("level-2-list");
        try {
          const domainListRes = await careerApiService.generateDomainAnalysis(
            { academic_profile_id: result.academic_profile_id },
            { signal: domainsCtrl.signal },
          );
          if (!mountedRef.current || domainsCtrl.signal.aborted) return;
          if (domainListRes.domains) {
            const nextDomains: Record<string, CareerDomainAnalysis> = {};
            domainListRes.domains.forEach((d) => {
              nextDomains[d.domain_id] = d;
            });
            setDomainsMap(nextDomains);
          }
        } catch {
          // Profile stays completed even if domain list fetch fails; user can retry
        }
      } catch (err) {
        if (!mountedRef.current || controller.signal.aborted) return;
        const formatted = formatCareerErrorMessage(err, language);
        if (formatted.code === "KNOWLEDGE_NOT_AVAILABLE") {
          setProfileState({
            status: "locked",
            errorCode: "KNOWLEDGE_NOT_AVAILABLE",
            errorMessage: formatted.message,
          });
        } else {
          setProfileState({
            status: "error",
            errorCode: formatted.code,
            errorMessage: formatted.message,
          });
        }
        setProfileStageMessage(null);
      }
    },
    [language, selectedState.facultyId, selectedState.majorId, createRequestController],
  );

  // -------------------------------------------------------------------------
  // LEVEL 2: Lazy Career Domain Generation
  // -------------------------------------------------------------------------
  const handleSelectDomain = useCallback(
    async (domainId: string, forceRegenerate = false) => {
      if (!profile || profileState.status !== "completed") return;

      setSelectedState((prev) => ({
        ...prev,
        domainId,
        occupationId: null,
        specializationId: null,
      }));
      setSelectedNodeId(domainId);

      // Do NOT re-call AI if this domain already has a valid completed result
      const existing = domainsMap[domainId];
      if (!forceRegenerate && existing?.status === "completed") {
        return;
      }

      setNodeStates((prev) => ({ ...prev, [domainId]: { status: "loading" } }));
      const controller = createRequestController(`domain:${domainId}`);

      try {
        const res = await careerApiService.generateDomainAnalysis(
          {
            academic_profile_id: profile.academic_profile_id,
            domain_id: domainId,
            force_regenerate: forceRegenerate,
          },
          { signal: controller.signal },
        );
        if (!mountedRef.current || controller.signal.aborted) return;

        if (res.status === "knowledge_not_available" || res.error_code === "KNOWLEDGE_NOT_AVAILABLE") {
          setProfileState({
            status: "locked",
            errorCode: "KNOWLEDGE_NOT_AVAILABLE",
            errorMessage:
              res.error_message ||
              (language === "en"
                ? KNOWLEDGE_NOT_AVAILABLE_MESSAGE_EN
                : KNOWLEDGE_NOT_AVAILABLE_MESSAGE_VI),
          });
          return;
        }

        const matched = res.domains.find((d) => d.domain_id === domainId) ?? res.domains[0];
        if (matched) {
          setDomainsMap((prev) => ({
            ...prev,
            [matched.domain_id]: { ...matched, status: "completed" },
          }));
          setNodeStates((prev) => ({
            ...prev,
            [matched.domain_id]: { status: "completed" },
          }));
        } else {
          setNodeStates((prev) => ({
            ...prev,
            [domainId]: {
              status: "error",
              errorCode: "AI_GENERATION_FAILED",
              errorMessage:
                language === "en"
                  ? "No analysis returned for this domain."
                  : "Không nhận được kết quả phân tích cho nhóm nghề này.",
            },
          }));
        }
      } catch (err) {
        if (!mountedRef.current || controller.signal.aborted) return;
        const formatted = formatCareerErrorMessage(err, language);
        setNodeStates((prev) => ({
          ...prev,
          [domainId]: {
            status: "error",
            errorCode: formatted.code,
            errorMessage: formatted.message,
          },
        }));
      }
    },
    [profile, profileState.status, domainsMap, language, createRequestController],
  );

  // -------------------------------------------------------------------------
  // LEVEL 3: Lazy Occupation Generation
  // -------------------------------------------------------------------------
  const handleSelectOccupation = useCallback(
    async (occupationId: string | null, forceRegenerate = false) => {
      setSelectedState((prev) => ({
        ...prev,
        occupationId,
        specializationId: null,
      }));

      if (!occupationId) {
        if (selectedState.domainId) setSelectedNodeId(selectedState.domainId);
        return;
      }

      setSelectedNodeId(occupationId);
      if (!profile || profileState.status !== "completed" || !selectedState.domainId) return;

      const existing = occupationsMap[occupationId];
      if (!forceRegenerate && existing?.status === "completed") {
        return;
      }

      setNodeStates((prev) => ({ ...prev, [occupationId]: { status: "loading" } }));
      const controller = createRequestController(`occ:${occupationId}`);

      try {
        const res = await careerApiService.generateOccupationAnalysis(
          {
            academic_profile_id: profile.academic_profile_id,
            domain_id: selectedState.domainId,
            occupation_id: occupationId,
            force_regenerate: forceRegenerate,
          },
          { signal: controller.signal },
        );
        if (!mountedRef.current || controller.signal.aborted) return;

        const matched =
          res.occupations.find((o) => o.occupation_id === occupationId) ?? res.occupations[0];
        if (matched) {
          setOccupationsMap((prev) => ({
            ...prev,
            [matched.occupation_id]: { ...matched, status: "completed" },
          }));
          setNodeStates((prev) => ({
            ...prev,
            [matched.occupation_id]: { status: "completed" },
          }));
        } else {
          setNodeStates((prev) => ({
            ...prev,
            [occupationId]: {
              status: "error",
              errorCode: "AI_GENERATION_FAILED",
              errorMessage:
                language === "en"
                  ? "No analysis returned for this occupation."
                  : "Không nhận được kết quả phân tích cho nghề nghiệp này.",
            },
          }));
        }
      } catch (err) {
        if (!mountedRef.current || controller.signal.aborted) return;
        const formatted = formatCareerErrorMessage(err, language);
        setNodeStates((prev) => ({
          ...prev,
          [occupationId]: {
            status: "error",
            errorCode: formatted.code,
            errorMessage: formatted.message,
          },
        }));
      }
    },
    [
      profile,
      profileState.status,
      selectedState.domainId,
      occupationsMap,
      language,
      createRequestController,
    ],
  );

  // -------------------------------------------------------------------------
  // LEVEL 4: Lazy Specialization Generation
  // -------------------------------------------------------------------------
  const handleSelectSpecialization = useCallback(
    async (specializationId: string | null, forceRegenerate = false) => {
      setSelectedState((prev) => ({
        ...prev,
        specializationId,
      }));

      if (!specializationId) {
        if (selectedState.occupationId) setSelectedNodeId(selectedState.occupationId);
        return;
      }

      setSelectedNodeId(specializationId);
      if (
        !profile ||
        profileState.status !== "completed" ||
        !selectedState.domainId ||
        !selectedState.occupationId
      ) {
        return;
      }

      const existing = specializationsMap[specializationId];
      if (!forceRegenerate && existing?.status === "completed") {
        return;
      }

      setNodeStates((prev) => ({ ...prev, [specializationId]: { status: "loading" } }));
      const controller = createRequestController(`spec:${specializationId}`);

      try {
        const res = await careerApiService.generateSpecializationAnalysis(
          {
            academic_profile_id: profile.academic_profile_id,
            domain_id: selectedState.domainId,
            occupation_id: selectedState.occupationId,
            specialization_id: specializationId,
            force_regenerate: forceRegenerate,
          },
          { signal: controller.signal },
        );
        if (!mountedRef.current || controller.signal.aborted) return;

        const matched =
          res.specializations.find((s) => s.specialization_id === specializationId) ??
          res.specializations[0];
        if (matched) {
          setSpecializationsMap((prev) => ({
            ...prev,
            [matched.specialization_id]: { ...matched, status: "completed" },
          }));
          setNodeStates((prev) => ({
            ...prev,
            [matched.specialization_id]: { status: "completed" },
          }));
        } else {
          setNodeStates((prev) => ({
            ...prev,
            [specializationId]: {
              status: "error",
              errorCode: "AI_GENERATION_FAILED",
              errorMessage:
                language === "en"
                  ? "No analysis returned for this specialization."
                  : "Không nhận được kết quả phân tích cho chuyên môn này.",
            },
          }));
        }
      } catch (err) {
        if (!mountedRef.current || controller.signal.aborted) return;
        const formatted = formatCareerErrorMessage(err, language);
        setNodeStates((prev) => ({
          ...prev,
          [specializationId]: {
            status: "error",
            errorCode: formatted.code,
            errorMessage: formatted.message,
          },
        }));
      }
    },
    [
      profile,
      profileState.status,
      selectedState.domainId,
      selectedState.occupationId,
      specializationsMap,
      language,
      createRequestController,
    ],
  );

  // Canvas node selection handler
  const handleSelectNodeFromCanvas = useCallback(
    (node: CareerNode) => {
      setSelectedNodeId(node.id);
      if (node.type === "domain") {
        void handleSelectDomain(node.domainId || node.id);
      } else if (node.type === "occupation") {
        void handleSelectOccupation(node.id);
      } else if (node.type === "specialization") {
        void handleSelectSpecialization(node.id);
      }
    },
    [handleSelectDomain, handleSelectOccupation, handleSelectSpecialization],
  );

  // Retry / Regenerate handlers (strictly isolated to the targeted node)
  const handleRetryOrRegenerate = useCallback(
    (node: CareerNode, forceRegenerate: boolean) => {
      if (node.type === "bachelor") {
        const docId = profile?.document_id ?? lastSubmittedDoc?.id;
        const docName = profile?.document_name ?? lastSubmittedDoc?.name ?? "transcript";
        if (docId) void handleAnalyzeDocument(docId, docName, forceRegenerate);
      } else if (node.type === "domain") {
        void handleSelectDomain(node.id, forceRegenerate);
      } else if (node.type === "occupation") {
        void handleSelectOccupation(node.id, forceRegenerate);
      } else if (node.type === "specialization") {
        void handleSelectSpecialization(node.id, forceRegenerate);
      }
    },
    [
      profile,
      lastSubmittedDoc,
      handleAnalyzeDocument,
      handleSelectDomain,
      handleSelectOccupation,
      handleSelectSpecialization,
    ],
  );

  const handleClearProfile = useCallback(() => {
    abortAllRequests();
    clearUserCareerState(userId);
    setProfile(null);
    setProfileState({ status: "idle" });
    setProfileStageMessage(null);
    setLastSubmittedDoc(null);
    setDomainsMap({});
    setOccupationsMap({});
    setSpecializationsMap({});
    setNodeStates({});
    setSelectedState((prev) => ({
      ...prev,
      domainId: null,
      occupationId: null,
      specializationId: null,
    }));
    setSelectedNodeId(null);
    setIsModalOpen(false);
    setModalNodeId(null);
  }, [abortAllRequests, userId]);

  const handleResetTree = useCallback(() => {
    setSelectedState((prev) => ({
      ...prev,
      domainId: null,
      occupationId: null,
      specializationId: null,
    }));
    setSelectedNodeId(null);
    setIsModalOpen(false);
    setModalNodeId(null);
  }, []);

  // Build graph dynamically from live Backend/AI state
  const { nodes, edges } = useMemo(
    () =>
      buildCareerTreeGraph({
        profile,
        profileState,
        domains: domainsMap,
        occupations: occupationsMap,
        specializations: specializationsMap,
        nodeStates,
        selectedState,
      }),
    [profile, profileState, domainsMap, occupationsMap, specializationsMap, nodeStates, selectedState],
  );

  // Always resolve the freshest modal node from the current graph
  const modalNode = useMemo(
    () => (modalNodeId ? nodes.find((n) => n.id === modalNodeId) ?? null : null),
    [modalNodeId, nodes],
  );

  const isProfileReady = profileState.status === "completed" && Boolean(profile);
  const isSkeleton = !isProfileReady || !selectedState.domainId;
  const knowledgeBlockedMessage =
    profileState.errorCode === "KNOWLEDGE_NOT_AVAILABLE"
      ? profileState.errorMessage ||
        (language === "en"
          ? KNOWLEDGE_NOT_AVAILABLE_MESSAGE_EN
          : KNOWLEDGE_NOT_AVAILABLE_MESSAGE_VI)
      : null;

  return (
    <div className="relative flex h-full w-full min-h-0 min-w-0 overflow-hidden bg-background">
      {/* 1. Main Radial Canvas */}
      <div className="relative flex-1 min-h-0 min-w-0 h-full overflow-hidden">
        <RadialCanvas
          nodes={nodes}
          edges={edges}
          selectedState={selectedState}
          selectedNodeId={selectedNodeId}
          onSelectNode={handleSelectNodeFromCanvas}
          onNodeCenteredAndOpenModal={(node) => {
            setModalNodeId(node.id);
            setIsModalOpen(true);
          }}
          onReset={handleResetTree}
          isSkeleton={isSkeleton}
          isProfileReady={isProfileReady}
          knowledgeBlockedMessage={knowledgeBlockedMessage}
        />
      </div>

      {/* 2. Collapsible Control Panel */}
      <CareerRightPanel
        isOpen={isRightPanelOpen}
        isDesktop={isDesktop}
        onToggleOpen={() => setIsRightPanelOpen((prev) => !prev)}
        onClose={() => setIsRightPanelOpen(false)}
        selectedState={selectedState}
        profile={profile}
        profileStatus={profileState.status}
        profileStageMessage={profileStageMessage}
        profileErrorMessage={profileState.errorMessage}
        knowledgeBlockedMessage={knowledgeBlockedMessage}
        domains={Object.values(domainsMap)}
        occupations={occupationsMap}
        onSelectFaculty={(facultyId) =>
          setSelectedState((prev) => ({ ...prev, facultyId }))
        }
        onSelectMajor={(majorId) =>
          setSelectedState((prev) => ({ ...prev, majorId }))
        }
        onSelectDomain={(domainId) => void handleSelectDomain(domainId)}
        onSelectOccupation={(occId) => void handleSelectOccupation(occId)}
        onSelectSpecialization={(specId) => void handleSelectSpecialization(specId)}
        onAnalyzeDocument={(docId, docName) => handleAnalyzeDocument(docId, docName)}
        onClearProfile={handleClearProfile}
      />

      {/* 3. Layer-Aware Node Detail Modal */}
      <NodeDetailModal
        node={modalNode}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onRetry={(node) => handleRetryOrRegenerate(node, false)}
        onRegenerate={(node) => handleRetryOrRegenerate(node, true)}
        onExploreChild={(level, id) => {
          if (level === "occupation") void handleSelectOccupation(id);
          if (level === "specialization") void handleSelectSpecialization(id);
        }}
      />
    </div>
  );
}
