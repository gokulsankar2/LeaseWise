/**
 * TypeScript interfaces for LeaseWise C3 entity types.
 * These mirror the C3 backend types defined in src/*.c3typ.
 */

export interface LwStudent {
  id: string;
  email: string;
  displayName?: string;
  campusFocus?: string;
  budgetPerPersonMonthly?: number;
  bedroomsWanted?: number;
  roommatesPlanned?: number;
  moveInTarget?: string;
  leaseTermMonths?: number;
  mustHaveAmenities?: string;
  provenance: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LwSchedule {
  id: string;
  student: { id: string };
  termName: string;
  termStart: string;
  termEnd: string;
  timezone: string;
  ingestSource?: string;
  provenance: string;
  meetings?: LwClassMeeting[];
}

export interface LwClassMeeting {
  id: string;
  schedule: { id: string };
  courseLabel: string;
  daysOfWeek: string;
  startTime: string;
  endTime: string;
  building?: { id: string; buildingCode?: string; buildingName?: string; campus?: string };
  rawLocation?: string;
  room?: string;
}

export interface LwCampusBuilding {
  id: string;
  buildingCode: string;
  buildingName: string;
  address?: string;
  campus?: string;
  lat?: number;
  lng?: number;
  coordQuality?: string;
  coordDeltaMeters?: number;
  pendingReview?: boolean;
  provenance: string;
}

export interface LwListing {
  id: string;
  externalId?: string;
  title?: string;
  addressDisplay?: string;
  zoneId?: string;
  lat?: number;
  lng?: number;
  bedrooms?: number;
  bathrooms?: number;
  rentTotalMonthly?: number;
  rentPerPersonMonthly?: number;
  securityDeposit?: number;
  feesOneTimeJson?: string;
  feesMonthlyJson?: string;
  amenities?: string;
  utilitiesIncluded?: string;
  estUtilitiesPerPersonMonthly?: number;
  leaseTermMonths?: number;
  availableFrom?: string;
  leaseTemplateAnalyzed?: boolean;
  priceFlag?: string | null;
  source: string;
  provenance: string;
  displayBadge: string;
  isRealListing?: boolean;
  trueMonthlyCost?: number;
  listedAt?: string;
  refreshedAt?: string;
}

export interface LwMarketRentBenchmark {
  id: string;
  fiscalYear: string;
  areaCode: string;
  areaLabel?: string;
  bedrooms: number;
  fmrMonthly: number;
  effectiveDate?: string;
  source: string;
  provenance: string;
}

export interface LeaseDocument {
  id: string;
  student: { id: string };
  originalFilename: string;
  mimeType?: string;
  pageCount?: number;
  ocrApplied?: boolean;
  redactedText?: string;
  processingStatus: string;
  processingError?: string;
  uploadedAt: string;
  retentionExpiresAt: string;
  shareAnonymized?: boolean;
}

export interface LeaseClause {
  id: string;
  leaseDocument: { id: string };
  sectionId?: string;
  clauseOrdinal: number;
  clauseText: string;
  pageNumber?: number;
  lineNumber?: number;
  charOffset?: number;
}

export interface LeaseFinding {
  id: string;
  leaseDocument: { id: string };
  leaseClause?: { id: string };
  label: 'standard' | 'advisory' | 'likely_unenforceable' | 'missing_required';
  ruleIdsJson?: string;
  explanationPlainEnglish?: string;
  confidence?: number;
  suggestedQuestionsJson?: string;
  suggestedEdit?: string;
  surfaced?: boolean;
  studentFeedback?: string;
}

export interface LeaseRule {
  id: string;
  ruleId: string;
  title: string;
  ruleType: string;
  severityIfMatched: 'red' | 'yellow' | 'missing';
  summary?: string;
  matchHintsJson?: string;
  citation?: string;
  sourceUrl?: string;
  jurisdiction?: string;
  verificationStatus?: string;
  verifiedOn?: string;
  verifiedBy?: string;
  libraryVersion?: string;
  provenance: string;
}

export interface LwCommuteProfile {
  id: string;
  student: { id: string };
  listing: { id: string };
  schedule: { id: string };
  homeLat?: number;
  homeLng?: number;
  weeklyCommuteMinutes?: number;
  semesterCommuteHours?: number;
  tripPlansJson?: string;
  gapAnalysisJson?: string;
  tightTransfersJson?: string;
  dataTier?: string;
  computedAt: string;
}

export interface CommuteTripPlan {
  kind: 'to_class' | 'to_home';
  day: string;
  meetingId: string;
  courseLabel: string;
  classStartTime?: string;
  classEndTime?: string;
  leaveByTime?: string;
  durationMinutes: number;
  routeDescription?: string;
  dataTier: string;
  backupDurationMinutes?: number | null;
  backupRouteDescription?: string | null;
}

export interface CommuteGapAnalysis {
  day: string;
  gapStart: string;
  gapEnd: string;
  gapMinutes: number;
  timeAtHomeMinutes: number;
  decision: boolean;
  explanation: string;
  dataTier: string;
}

export interface CommuteTightTransfer {
  day: string;
  fromMeetingId: string;
  fromCourse: string;
  toMeetingId: string;
  toCourse: string;
  availableMinutes: number;
  estimatedTransitMinutes: number;
  missRatePct: number;
  dataTier: string;
}

export interface LwMatchRequest {
  id: string;
  student: { id: string };
  nlQuery?: string;
  parsedFiltersJson?: string;
  weightsJson?: string;
  schedule?: { id: string };
  requestedAt: string;
  noResultsSuggestion?: string | null;
}

export interface LwMatchResult {
  id: string;
  matchRequest: { id: string };
  listing: LwListing;
  overallScore?: number;
  scoreBreakdownJson?: string;
  rank?: number;
  passedHardFilters?: boolean;
}

export interface ZoneTravelFallback {
  id: string;
  zoneId: string;
  zoneLabel?: string;
  toCampus: string;
  straightLineM?: number;
  walkMinEst?: number;
  busDoorDoorMinP50Est?: number;
  busDoorDoorMinP85Est?: number;
  dataTier: string;
  provenance: string;
}

export interface LwSavedListing {
  id: string;
  student: { id: string };
  listing: LwListing;
  savedAt: string;
}

export interface LwAgentRun {
  id: string;
  student?: { id: string };
  agentType: string;
  inputHash?: string;
  toolsCalledJson?: string;
  latencyMs?: number;
  tokenCount?: number;
  outputJson?: string;
  userFeedback?: string;
  startedAt: string;
  completedAt?: string;
  success?: boolean;
  errorMessage?: string;
}

/** One row of LwAgentRun.UsageSummary.byAgentTypeJson */
export interface AgentUsageByType {
  agentType: string;
  runCount: number;
  tokenCount: number;
}

/** Return shape of LwAgentRun.usageSummary */
export interface AgentUsageSummary {
  windowHours: number | null;
  totalRuns: number;
  totalTokens: number;
  quotaRejections: number;
  latencyP50Ms: number | null;
  latencyP95Ms: number | null;
  activeStudentCount: number;
  byAgentTypeJson: string;
}

export interface LeaseEvalRun {
  id: string;
  runAt: string;
  accuracy: number;
  totalCases: number;
  passedCases: number;
  hallucinatedCitationCount: number;
  redPrecision: number | null;
  redRecall: number | null;
  passedGate: boolean;
}

/** Return shape of RouterAgent.ask */
export interface RouterAnswerResult {
  intent: 'match' | 'lease' | 'commute' | 'multi_step' | 'account_help' | 'out_of_scope';
  planStepsJson: string;
  answer: string;
  deepLinksJson: string;
  agentRunId?: string | null;
  clarifyingQuestion?: string | null;
}

export interface RouterPlanStep {
  label: string;
  status: 'done' | 'skipped';
  resultSummary: string;
}

export interface RouterDeepLink {
  label: string;
  path: string;
}

/** Generic C3 fetch result shape */
export interface FetchResult<T> {
  objs: T[];
  count: number;
  hasMore?: boolean;
}

/** Return shape of HousingMatchEngine.parseNlQuery */
export interface ParsedHousingQuery {
  parsedFiltersJson: string;
  summary: string;
}

/** Parsed structured filters, as stored in LwMatchRequest.parsedFiltersJson / HousingMatchEngine.ParsedQuery */
export interface HousingMatchFilters {
  maxBudgetPerPerson: number | null;
  minBedrooms: number | null;
  maxBedrooms: number | null;
  requiredAmenities: string[];
}

/** Scoring weights, as stored in LwMatchRequest.weightsJson (0-100 sliders, pre-normalization) */
export interface HousingMatchWeights {
  cost: number;
  commute: number;
  leaseRisk: number;
  amenityFit: number;
}

/** Shape of LwMatchResult.scoreBreakdownJson */
export interface HousingMatchScoreBreakdown {
  costScore: number;
  commuteScore: number;
  leaseRiskScore: number;
  amenityScore: number;
  weights: HousingMatchWeights;
  raw: {
    trueMonthlyCost: number;
    semesterCommuteHours: number | null;
    commuteDataTier: string | null;
    priceFlag: string | null;
  };
}
