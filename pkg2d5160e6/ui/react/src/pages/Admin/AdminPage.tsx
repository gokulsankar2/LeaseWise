import { useState, useEffect, useCallback } from 'react';
import type { ReactNode } from 'react';
import { Database, Shield, Activity, BookOpen, CheckCircle, AlertTriangle, XCircle, MapPin, Key, Loader2, Brain, CircleAlert, FileWarning, Gauge, ArrowRight, RotateCcw } from 'lucide-react';
import { c3Call } from '@/c3Action';
import { useErrorBoundary } from '@/components/ErrorBoundary/ErrorBoundaryContext';
import type { LeaseRule, FetchResult, AgentUsageSummary, AgentUsageByType, LeaseEvalRun as LeaseEvalRunRecord } from '@/Interfaces';

interface DataSourceStatus {
  name: string;
  status: 'OK' | 'NEEDS_KEY' | 'BLOCKED' | 'ERROR' | 'SAMPLE';
  latency?: string;
  sampleRecord?: string;
  nextAction: string;
}

const STATIC_DATA_SOURCES: DataSourceStatus[] = [
  {
    name: 'RentCast API (live listings)',
    status: 'NEEDS_KEY',
    nextAction: 'Sign up at rentcast.io, add API key to secret store as RENTCAST_API_KEY',
  },
  {
    name: 'HUD Fair Market Rents API',
    status: 'NEEDS_KEY',
    nextAction: 'Register at huduser.gov, add token as HUD_API_TOKEN',
  },
  {
    name: 'U.S. Census Geocoder',
    status: 'OK',
    latency: 'free, no key',
    sampleRecord: 'Verified: 530 S State St -> 42.275, -83.741 (matches seed within 5m)',
    nextAction: 'No action required (free, no key)',
  },
  {
    name: 'OpenStreetMap Nominatim (geocoding backup)',
    status: 'OK',
    latency: '≤1 req/sec',
    sampleRecord: 'Used automatically when Census has no match',
    nextAction: 'No action required (open, rate-limited)',
  },
  {
    name: 'U-M Magic Bus API',
    status: 'NEEDS_KEY',
    nextAction: 'Request Magic Bus API access, add key as MAGIC_BUS_API_KEY',
  },
  {
    name: 'TheRide GTFS Static',
    status: 'BLOCKED',
    nextAction: 'Download from Transitland / Mobility Database, add attribution banner in UI',
  },
  {
    name: 'TheRide GTFS-Realtime',
    status: 'BLOCKED',
    nextAction: 'Obtain GTFS-RT feed URL after GTFS static is configured',
  },
  {
    name: 'Sample seed data (listings, buildings, rules)',
    status: 'SAMPLE',
    sampleRecord: '10 listings, 20 buildings, 30 lease rules',
    nextAction: 'Loaded — connect live sources above to replace',
  },
];

interface BackfillResult {
  totalBuildings: number;
  geocodedCount: number;
  flaggedCount: number;
  unmatchedCount: number;
  flaggedBuildingsJson: string;
}

interface LeaseEvalCaseResult {
  caseId: string;
  expectedLabel: string;
  actualLabel: string;
  passed: boolean;
  expectedRuleIds: string[];
  actualRuleIds: string[];
  hallucinatedCitations: string[];
}

interface LeaseEvalSummary {
  totalCases: number;
  passedCases: number;
  accuracy: number;
  hallucinatedCitationCount: number;
  redPrecision: number | null;
  redRecall: number | null;
  caseResultsJson: string;
}

interface DemoResetResult {
  deletedMatchRequests: number;
  deletedCommuteProfiles: number;
  deletedLeaseDocuments: number;
  preservedLeaseDocuments: number;
  reseeded: boolean;
}

interface CircuitBreakerStateRecord {
  id: string;
  sourceName: string;
  consecutiveFailures: number;
  state: string;
  openedAt?: string;
  lastFailureAt?: string;
  lastSuccessAt?: string;
}

export function AdminPage() {
  const { reportError } = useErrorBoundary();
  const [rules, setRules] = useState<LeaseRule[]>([]);
  const [rulesLoading, setRulesLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'sources' | 'rules' | 'evals' | 'usage'>('sources');

  const [routesConfigured, setRoutesConfigured] = useState<boolean | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [savingKey, setSavingKey] = useState(false);
  const [keyMessage, setKeyMessage] = useState<string | null>(null);

  const [backfillRunning, setBackfillRunning] = useState(false);
  const [backfillResult, setBackfillResult] = useState<BackfillResult | null>(null);

  const [bedrockConfigured, setBedrockConfigured] = useState<boolean | null>(null);
  const [awsAccessKeyId, setAwsAccessKeyId] = useState('');
  const [awsSecretKey, setAwsSecretKey] = useState('');
  const [awsRegion, setAwsRegion] = useState('us-east-1');
  const [savingBedrock, setSavingBedrock] = useState(false);
  const [bedrockMessage, setBedrockMessage] = useState<string | null>(null);

  const [leaseEvalRunning, setLeaseEvalRunning] = useState(false);
  const [leaseEvalSummary, setLeaseEvalSummary] = useState<LeaseEvalSummary | null>(null);
  const [evalHistory, setEvalHistory] = useState<LeaseEvalRunRecord[]>([]);
  const [evalHistoryLoading, setEvalHistoryLoading] = useState(true);

  const [resetRunning, setResetRunning] = useState(false);
  const [resetResult, setResetResult] = useState<DemoResetResult | null>(null);
  const [breakerStates, setBreakerStates] = useState<CircuitBreakerStateRecord[]>([]);

  const [usageLoading, setUsageLoading] = useState(true);
  const [usage24h, setUsage24h] = useState<AgentUsageSummary | null>(null);
  const [usageAllTime, setUsageAllTime] = useState<AgentUsageSummary | null>(null);

  const refreshUsage = useCallback(async () => {
    setUsageLoading(true);
    try {
      const [last24h, allTime]: [AgentUsageSummary, AgentUsageSummary] = await Promise.all([
        c3Call('LwAgentRun', 'usageSummary', null, [24]),
        c3Call('LwAgentRun', 'usageSummary', null, [null]),
      ]);
      setUsage24h(last24h);
      setUsageAllTime(allTime);
    } catch (err) {
      reportError(err as Error);
    } finally {
      setUsageLoading(false);
    }
  }, [reportError]);

  const refreshBreakerStates = useCallback(async () => {
    try {
      const result: FetchResult<CircuitBreakerStateRecord> = await c3Call('CircuitBreakerState', 'fetch', null, [{
        limit: 20,
        include: 'id, sourceName, consecutiveFailures, state, openedAt, lastFailureAt, lastSuccessAt',
      }]);
      setBreakerStates(result.objs || []);
    } catch (err) {
      reportError(err as Error);
    }
  }, [reportError]);

  const refreshEvalHistory = useCallback(async () => {
    setEvalHistoryLoading(true);
    try {
      const result: FetchResult<LeaseEvalRunRecord> = await c3Call('LeaseEvalRun', 'fetch', null, [{
        limit: 10,
        order: 'descending(runAt)',
        include: 'id, runAt, accuracy, totalCases, passedCases, hallucinatedCitationCount, redPrecision, redRecall, passedGate',
      }]);
      setEvalHistory(result.objs || []);
    } catch (err) {
      reportError(err as Error);
    } finally {
      setEvalHistoryLoading(false);
    }
  }, [reportError]);

  const refreshRoutesStatus = useCallback(async () => {
    try {
      const configured: boolean = await c3Call('GoogleRoutesConfig', 'isConfigured', null, []);
      setRoutesConfigured(configured);
    } catch (err) {
      reportError(err as Error);
    }
  }, [reportError]);

  const refreshBedrockStatus = useCallback(async () => {
    try {
      const configured: boolean = await c3Call('LeaseWiseLlmConfig', 'isConfigured', null, []);
      setBedrockConfigured(configured);
    } catch (err) {
      reportError(err as Error);
    }
  }, [reportError]);

  useEffect(() => {
    let cancelled = false;
    const fetchRules = async () => {
      try {
        setRulesLoading(true);
        const result: FetchResult<LeaseRule> = await c3Call('LeaseRule', 'fetch', null, [{
          limit: 50,
          offset: 0,
          order: 'severityIfMatched',
          include: 'id, ruleId, title, ruleType, severityIfMatched, citation, jurisdiction, verificationStatus, libraryVersion',
        }]);
        if (!cancelled) {
          setRules(result.objs || []);
        }
      } catch (err) {
        if (!cancelled) reportError(err as Error);
      } finally {
        if (!cancelled) setRulesLoading(false);
      }
    };
    fetchRules();
    refreshRoutesStatus();
    refreshBedrockStatus();
    refreshUsage();
    refreshEvalHistory();
    refreshBreakerStates();
    return () => { cancelled = true; };
  }, [reportError, refreshRoutesStatus, refreshBedrockStatus, refreshUsage, refreshEvalHistory, refreshBreakerStates]);

  const handleSaveKey = async () => {
    if (!apiKeyInput.trim()) {
      setKeyMessage('Enter a key before saving.');
      return;
    }
    setSavingKey(true);
    setKeyMessage(null);
    try {
      await c3Call('GoogleRoutesConfig', 'setApiKey', null, [apiKeyInput.trim()]);
      setApiKeyInput('');
      setKeyMessage('Google Routes API key saved. Live routing is now active.');
      await refreshRoutesStatus();
    } catch (err) {
      reportError(err as Error);
    } finally {
      setSavingKey(false);
    }
  };

  const handleClearKey = async () => {
    setSavingKey(true);
    setKeyMessage(null);
    try {
      await c3Call('GoogleRoutesConfig', 'clearApiKey', null, []);
      setKeyMessage('Google Routes API key removed. Falling back to scheduled/fallback tier.');
      await refreshRoutesStatus();
    } catch (err) {
      reportError(err as Error);
    } finally {
      setSavingKey(false);
    }
  };

  const handleBackfill = async () => {
    setBackfillRunning(true);
    try {
      const result: BackfillResult = await c3Call('GeocodingService', 'backfillBuildings', null, []);
      setBackfillResult(result);
    } catch (err) {
      reportError(err as Error);
    } finally {
      setBackfillRunning(false);
    }
  };

  const handleSaveBedrock = async () => {
    if (!awsAccessKeyId.trim() || !awsSecretKey.trim() || !awsRegion.trim()) {
      setBedrockMessage('Access key, secret key, and region are all required.');
      return;
    }
    setSavingBedrock(true);
    setBedrockMessage(null);
    try {
      await c3Call('LeaseWiseLlmClient', 'setCredentials', null, [
        awsAccessKeyId.trim(), awsSecretKey.trim(), awsRegion.trim(), null,
      ]);
      setAwsAccessKeyId('');
      setAwsSecretKey('');
      setBedrockMessage('Connected. Lease classification and Lease Chat now route through your AWS Bedrock account.');
      await refreshBedrockStatus();
    } catch (err) {
      reportError(err as Error);
    } finally {
      setSavingBedrock(false);
    }
  };

  const handleClearBedrock = async () => {
    setSavingBedrock(true);
    setBedrockMessage(null);
    try {
      await c3Call('LeaseWiseLlmClient', 'clearCredentials', null, []);
      setBedrockMessage('AWS Bedrock override removed. Falling back to the platform default completion client.');
      await refreshBedrockStatus();
    } catch (err) {
      reportError(err as Error);
    } finally {
      setSavingBedrock(false);
    }
  };

  const handleRunLeaseEval = async () => {
    setLeaseEvalRunning(true);
    try {
      const result: LeaseEvalSummary = await c3Call('LeaseEvalRunner', 'runLeaseEvalCases', null, []);
      setLeaseEvalSummary(result);
      await refreshEvalHistory();
    } catch (err) {
      reportError(err as Error);
    } finally {
      setLeaseEvalRunning(false);
    }
  };

  const handleResetDemo = async () => {
    if (!window.confirm(
      "Reset the judge_demo account? This deletes any housing searches, cached commute profiles, and any lease the judge uploaded during their session (the one canonical pre-analyzed sample lease is kept), then restores the student profile, schedule, and 3 saved listings to their shipped values."
    )) {
      return;
    }
    setResetRunning(true);
    setResetResult(null);
    try {
      const result: DemoResetResult = await c3Call('DemoResetService', 'resetJudgeDemo', null, []);
      setResetResult(result);
    } catch (err) {
      reportError(err as Error);
    } finally {
      setResetRunning(false);
    }
  };

  const dataSources: DataSourceStatus[] = [
    ...STATIC_DATA_SOURCES.slice(0, 4),
    {
      name: 'Google Routes API (routing)',
      status: routesConfigured ? 'OK' : 'NEEDS_KEY',
      latency: routesConfigured ? 'connected' : undefined,
      sampleRecord: routesConfigured ? 'Live traffic-aware routing active' : undefined,
      nextAction: routesConfigured
        ? 'Connected — commute estimates use live tier'
        : 'Paste your API key in the card below (never through chat)',
    },
    {
      name: 'Lease Agent LLM (clause classification + Lease Chat)',
      status: 'OK',
      latency: bedrockConfigured ? 'connected (custom AWS account)' : 'connected (platform default)',
      sampleRecord: bedrockConfigured
        ? 'Routing through your own AWS Bedrock account'
        : "Routing through the platform's default-completions client — no setup needed",
      nextAction: bedrockConfigured
        ? 'Using your custom AWS Bedrock override'
        : 'Already working out of the box. Optionally bring your own AWS Bedrock account in the card below.',
    },
    ...STATIC_DATA_SOURCES.slice(4),
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-8 py-5 border-b border-border bg-card">
        <h1 className="text-2xl font-bold text-foreground">Admin Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Data source health, rule library editor, and observability.
        </p>
      </div>

      {/* Tabs */}
      <div className="px-8 border-b border-border bg-card">
        <div className="flex gap-0">
          {([
            { id: 'sources', label: 'Data Sources', icon: Database },
            { id: 'rules', label: 'Rule Library', icon: BookOpen },
            { id: 'evals', label: 'Eval Results', icon: Activity },
            { id: 'usage', label: 'Token Usage', icon: Gauge },
          ] as const).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === id
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-8 py-6 max-w-5xl">
        {activeTab === 'sources' && (
          <div>
            <h2 className="text-sm font-semibold text-foreground mb-4">
              External Data Source Status
            </h2>
            <div className="space-y-2">
              {dataSources.map((source) => (
                <DataSourceRow key={source.name} source={source} />
              ))}
            </div>

            {/* Circuit breakers */}
            {breakerStates.length > 0 && (
              <div className="mt-4 rounded-sm border border-border bg-card p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Activity className="size-4 text-primary" />
                  <h3 className="text-sm font-semibold text-foreground">Circuit Breakers</h3>
                </div>
                <p className="text-xs text-muted-foreground mb-3">
                  A source with 3 consecutive failures trips open for 5 minutes — every caller skips
                  straight to its fallback tier instead of waiting out a timeout on every request.
                </p>
                <div className="space-y-1.5">
                  {breakerStates.map((b) => (
                    <div key={b.id} className="flex items-center justify-between text-sm rounded-xs bg-muted px-2 py-1.5">
                      <span className="font-mono text-foreground">{b.sourceName}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">{b.consecutiveFailures} consecutive failure(s)</span>
                        <span className={`text-xs font-medium px-1.5 py-0.5 rounded-xs border ${
                          b.state === 'open'
                            ? 'bg-[var(--c3-style-basic-bg-danger-subtle)] text-[var(--c3-style-basic-fg-danger)] border-[var(--c3-style-basic-border-danger)]'
                            : 'bg-[var(--c3-style-basic-bg-success-subtle)] text-[var(--c3-style-basic-fg-success)] border-[var(--c3-style-basic-border-success)]'
                        }`}>
                          {b.state}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-4 rounded-sm border border-border bg-muted px-4 py-3">
              <p className="text-xs text-muted-foreground">
                <Shield className="size-3 inline mr-1" />
                API keys are stored in the platform secret store. Never enter keys in chat — use
                the secure fields below, which send the value directly to the backend.
              </p>
            </div>

            {/* Optional: bring your own AWS Bedrock model (advanced) */}
            <div className="mt-6 rounded-sm border border-border bg-card p-4">
              <div className="flex items-center gap-2 mb-2">
                <Brain className="size-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">Optional: bring your own AWS Bedrock model (advanced)</h3>
                {bedrockConfigured !== null && (
                  <span className={`text-xs font-medium px-1.5 py-0.5 rounded-xs border ${
                    bedrockConfigured
                      ? 'bg-[var(--c3-style-basic-bg-success-subtle)] text-[var(--c3-style-basic-fg-success)] border-[var(--c3-style-basic-border-success)]'
                      : 'bg-muted text-muted-foreground border-border'
                  }`}>
                    {bedrockConfigured ? 'Using your AWS account' : 'Using platform default'}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                Lease clause classification and Lease Chat already work out of the box via the
                platform's built-in LLM — no setup required. Only fill this in if you want to
                route those calls through your own AWS Bedrock account instead (e.g. for a
                different model or your own usage billing). Credentials are sent directly to the
                C3 secret store — never through chat or stored in code.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                <div>
                  <label htmlFor="aws-access-key" className="text-xs font-medium text-muted-foreground block mb-1">
                    Access key ID
                  </label>
                  <input
                    id="aws-access-key"
                    type="password"
                    value={awsAccessKeyId}
                    onChange={(e) => setAwsAccessKeyId(e.target.value)}
                    placeholder="AKIA..."
                    className="w-full rounded-xs border border-input bg-background text-foreground text-sm px-2 py-1.5"
                    autoComplete="off"
                  />
                </div>
                <div>
                  <label htmlFor="aws-secret-key" className="text-xs font-medium text-muted-foreground block mb-1">
                    Secret access key
                  </label>
                  <input
                    id="aws-secret-key"
                    type="password"
                    value={awsSecretKey}
                    onChange={(e) => setAwsSecretKey(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xs border border-input bg-background text-foreground text-sm px-2 py-1.5"
                    autoComplete="off"
                  />
                </div>
                <div>
                  <label htmlFor="aws-region" className="text-xs font-medium text-muted-foreground block mb-1">
                    Region
                  </label>
                  <input
                    id="aws-region"
                    type="text"
                    value={awsRegion}
                    onChange={(e) => setAwsRegion(e.target.value)}
                    placeholder="us-east-1"
                    className="w-full rounded-xs border border-input bg-background text-foreground text-sm px-2 py-1.5"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveBedrock}
                  disabled={savingBedrock}
                  className="px-3 py-1.5 rounded-xs bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {savingBedrock && <Loader2 className="size-3.5 animate-spin" />}
                  Save credentials
                </button>
                {bedrockConfigured && (
                  <button
                    type="button"
                    onClick={handleClearBedrock}
                    disabled={savingBedrock}
                    className="px-3 py-1.5 rounded-xs border border-border text-foreground text-sm font-medium hover:bg-muted disabled:opacity-50"
                  >
                    Disconnect
                  </button>
                )}
              </div>
              {bedrockMessage && (
                <p className="text-xs text-muted-foreground mt-2">{bedrockMessage}</p>
              )}
            </div>

            {/* Connect Google Routes card */}
            <div className="mt-4 rounded-sm border border-border bg-card p-4">
              <div className="flex items-center gap-2 mb-2">
                <Key className="size-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">Connect Google Routes</h3>
                {routesConfigured !== null && (
                  <span className={`text-xs font-medium px-1.5 py-0.5 rounded-xs border ${
                    routesConfigured
                      ? 'bg-[var(--c3-style-basic-bg-success-subtle)] text-[var(--c3-style-basic-fg-success)] border-[var(--c3-style-basic-border-success)]'
                      : 'bg-muted text-muted-foreground border-border'
                  }`}>
                    {routesConfigured ? 'Connected' : 'Not connected'}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                Paste your Google Routes API key here. It is sent directly to the C3 secret store —
                never through chat or stored in code.
              </p>
              <div className="flex items-center gap-2">
                <label htmlFor="routes-api-key" className="sr-only">Google Routes API key</label>
                <input
                  id="routes-api-key"
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="AIza..."
                  className="flex-1 rounded-xs border border-input bg-background text-foreground text-sm px-2 py-1.5"
                  autoComplete="off"
                />
                <button
                  type="button"
                  onClick={handleSaveKey}
                  disabled={savingKey}
                  className="px-3 py-1.5 rounded-xs bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {savingKey && <Loader2 className="size-3.5 animate-spin" />}
                  Save key
                </button>
                {routesConfigured && (
                  <button
                    type="button"
                    onClick={handleClearKey}
                    disabled={savingKey}
                    className="px-3 py-1.5 rounded-xs border border-border text-foreground text-sm font-medium hover:bg-muted disabled:opacity-50"
                  >
                    Disconnect
                  </button>
                )}
              </div>
              {keyMessage && (
                <p className="text-xs text-muted-foreground mt-2">{keyMessage}</p>
              )}
            </div>

            {/* Geocoding backfill card */}
            <div className="mt-4 rounded-sm border border-border bg-card p-4">
              <div className="flex items-center gap-2 mb-2">
                <MapPin className="size-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">Campus Building Geocoding</h3>
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                Re-geocodes every campus building against the free Census Geocoder (Nominatim
                backup). Deltas over 150m from the seeded location are flagged for review, never
                overwritten silently.
              </p>
              <button
                type="button"
                onClick={handleBackfill}
                disabled={backfillRunning}
                className="px-3 py-1.5 rounded-xs bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5"
              >
                {backfillRunning && <Loader2 className="size-3.5 animate-spin" />}
                Run geocoding backfill
              </button>
              {backfillResult && (
                <div className="mt-3 text-sm">
                  <p className="text-foreground">
                    Checked <strong>{backfillResult.totalBuildings}</strong> buildings:{' '}
                    <strong>{backfillResult.geocodedCount}</strong> geocoded,{' '}
                    <strong className={backfillResult.flaggedCount > 0 ? 'text-[var(--c3-style-basic-fg-warning)]' : ''}>
                      {backfillResult.flaggedCount}
                    </strong>{' '}
                    flagged for review, <strong>{backfillResult.unmatchedCount}</strong> unmatched.
                  </p>
                  {backfillResult.flaggedCount > 0 && (
                    <pre className="mt-2 text-xs bg-muted rounded-xs p-2 overflow-x-auto text-muted-foreground">
                      {JSON.stringify(JSON.parse(backfillResult.flaggedBuildingsJson || '[]'), null, 2)}
                    </pre>
                  )}
                </div>
              )}
            </div>

            {/* Reset demo card */}
            <div className="mt-4 rounded-sm border border-border bg-card p-4">
              <div className="flex items-center gap-2 mb-2">
                <RotateCcw className="size-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">Reset Demo</h3>
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                Clears any housing searches, cached commute profiles, and judge-uploaded leases from the
                <code> seed_student_judge_demo</code> account (the one pre-analyzed sample lease is kept —
                re-running it costs real LLM calls), then restores the profile, schedule, and 3 saved
                listings to their shipped values. Use this between demo runs.
              </p>
              <button
                type="button"
                onClick={handleResetDemo}
                disabled={resetRunning}
                className="px-3 py-1.5 rounded-xs border border-border text-foreground text-sm font-medium hover:bg-muted disabled:opacity-50 flex items-center gap-1.5"
              >
                {resetRunning && <Loader2 className="size-3.5 animate-spin" />}
                Reset judge_demo account
              </button>
              {resetResult && (
                <p className="mt-3 text-sm text-foreground">
                  Deleted <strong>{resetResult.deletedMatchRequests}</strong> housing search(es),{' '}
                  <strong>{resetResult.deletedCommuteProfiles}</strong> cached commute profile(s), and{' '}
                  <strong>{resetResult.deletedLeaseDocuments}</strong> judge-uploaded lease(s)
                  {' '}(kept <strong>{resetResult.preservedLeaseDocuments}</strong> canonical sample lease(s)).
                  Profile, schedule, and saved listings restored to their shipped values.
                </p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'rules' && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-foreground">
                Michigan Lease Rule Library ({rules.length} rules)
              </h2>
              <span className="text-xs text-muted-foreground">v0.1.0</span>
            </div>
            {rulesLoading ? (
              <div className="text-center py-8 text-muted-foreground">Loading rules…</div>
            ) : (
              <div className="rounded-sm border border-border overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted">
                      <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Severity</th>
                      <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Rule ID</th>
                      <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Title</th>
                      <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Citation</th>
                      <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rules.map((rule) => (
                      <tr key={rule.id} className="border-b border-border last:border-0 hover:bg-muted">
                        <td className="px-3 py-2">
                          <SeverityBadge severity={rule.severityIfMatched} />
                        </td>
                        <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{rule.ruleId}</td>
                        <td className="px-3 py-2 text-foreground">{rule.title}</td>
                        <td className="px-3 py-2 text-xs text-muted-foreground">{rule.citation}</td>
                        <td className="px-3 py-2">
                          <VerificationStatus status={rule.verificationStatus} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'evals' && (
          <div>
            <h2 className="text-sm font-semibold text-foreground mb-4">Evaluation Results</h2>
            <div className="rounded-sm border border-[var(--c3-style-basic-border-accent)] bg-[var(--c3-style-basic-bg-accent-subtle)] px-4 py-3 mb-4">
              <p className="text-sm text-foreground">
                <strong>Commute eval (Phase 2):</strong> 6 of 8 property-based checks pass against
                live backend data (see <code>data/eval/commute_eval_cases.json</code>); C06 and C08
                (data-tier labeling and degraded mode) pass by construction — every estimate
                carries a <code>dataTier</code> field, and routing already runs in fallback mode
                with no API keys configured.
              </p>
            </div>

            <div className="rounded-sm border border-border bg-card p-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold text-foreground">
                  Lease Classification Eval (Phase 3)
                </h3>
                <button
                  type="button"
                  onClick={handleRunLeaseEval}
                  disabled={leaseEvalRunning}
                  className="px-3 py-1.5 rounded-xs bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {leaseEvalRunning && <Loader2 className="size-3.5 animate-spin" />}
                  Run 25 eval cases
                </button>
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                Runs <code>data/eval/lease_eval_cases.json</code> through the real retrieval +
                LLM-judge pipeline. Gate: ≥90% accuracy, 0 hallucinated citations. Works out of
                the box via the platform's default LLM — no setup needed.
              </p>
              {leaseEvalSummary && (
                <div>
                  <div className="grid grid-cols-4 gap-2 mb-3">
                    <StatTile
                      label="Accuracy"
                      value={`${(leaseEvalSummary.accuracy * 100).toFixed(0)}%`}
                      good={leaseEvalSummary.accuracy >= 0.9}
                    />
                    <StatTile
                      label="Passed"
                      value={`${leaseEvalSummary.passedCases}/${leaseEvalSummary.totalCases}`}
                      good={leaseEvalSummary.accuracy >= 0.9}
                    />
                    <StatTile
                      label="Hallucinated citations"
                      value={`${leaseEvalSummary.hallucinatedCitationCount}`}
                      good={leaseEvalSummary.hallucinatedCitationCount === 0}
                    />
                    <StatTile
                      label="Red recall"
                      value={leaseEvalSummary.redRecall != null ? `${(leaseEvalSummary.redRecall * 100).toFixed(0)}%` : 'n/a'}
                      good={leaseEvalSummary.redRecall == null || leaseEvalSummary.redRecall >= 0.8}
                    />
                  </div>
                  <div className={`flex items-center gap-2 rounded-sm border px-3 py-2 text-sm mb-3 ${
                    leaseEvalSummary.accuracy >= 0.9 && leaseEvalSummary.hallucinatedCitationCount === 0
                      ? 'border-[var(--c3-style-basic-border-success)] bg-[var(--c3-style-basic-bg-success-subtle)] text-[var(--c3-style-basic-fg-success)]'
                      : 'border-[var(--c3-style-basic-border-danger)] bg-[var(--c3-style-basic-bg-danger-subtle)] text-[var(--c3-style-basic-fg-danger)]'
                  }`}>
                    {leaseEvalSummary.accuracy >= 0.9 && leaseEvalSummary.hallucinatedCitationCount === 0
                      ? <><CheckCircle className="size-4 shrink-0" /> Deploy gate PASSES</>
                      : <><XCircle className="size-4 shrink-0" /> Deploy gate FAILS — accuracy must be ≥90% with 0 hallucinated citations</>}
                  </div>
                  <details>
                    <summary className="text-xs text-muted-foreground cursor-pointer">Per-case results</summary>
                    <div className="mt-2 space-y-1">
                      {(JSON.parse(leaseEvalSummary.caseResultsJson) as LeaseEvalCaseResult[]).map((c) => (
                        <div
                          key={c.caseId}
                          className={`text-xs rounded-xs px-2 py-1 flex items-center gap-2 ${
                            c.passed ? 'bg-muted' : 'bg-[var(--c3-style-basic-bg-danger-subtle)]'
                          }`}
                        >
                          {c.passed ? (
                            <CheckCircle className="size-3 text-[var(--c3-style-basic-fg-success)] shrink-0" />
                          ) : (
                            <XCircle className="size-3 text-[var(--c3-style-basic-fg-danger)] shrink-0" />
                          )}
                          <span className="font-mono">{c.caseId}</span>
                          <span className="text-muted-foreground">expected: {c.expectedLabel}</span>
                          <span className="text-muted-foreground">actual: {c.actualLabel}</span>
                          {c.hallucinatedCitations.length > 0 && (
                            <span className="text-[var(--c3-style-basic-fg-danger)]">
                              hallucinated: {c.hallucinatedCitations.join(', ')}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </details>
                </div>
              )}
            </div>

            {/* Accuracy trend over time */}
            <div className="mt-4 rounded-sm border border-border bg-card p-4">
              <h3 className="text-sm font-semibold text-foreground mb-2">Accuracy trend</h3>
              <p className="text-xs text-muted-foreground mb-3">
                Every run of the eval gate above is persisted to <code>LeaseEvalRun</code>, most recent first.
              </p>
              {evalHistoryLoading && evalHistory.length === 0 ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : evalHistory.length === 0 ? (
                <p className="text-sm text-muted-foreground">No eval runs yet — click "Run 25 eval cases" above.</p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-muted-foreground border-b border-border">
                      <th className="py-1 pr-2 font-medium">Run at</th>
                      <th className="py-1 pr-2 font-medium text-right">Accuracy</th>
                      <th className="py-1 pr-2 font-medium text-right">Hallucinated</th>
                      <th className="py-1 pr-2 font-medium text-right">Red recall</th>
                      <th className="py-1 pr-2 font-medium text-right">Gate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evalHistory.map((run) => (
                      <tr key={run.id} className="border-b border-border/50 last:border-0">
                        <td className="py-1 pr-2 text-muted-foreground">{new Date(run.runAt).toLocaleString()}</td>
                        <td className="py-1 pr-2 text-right text-foreground">{(run.accuracy * 100).toFixed(0)}%</td>
                        <td className="py-1 pr-2 text-right text-foreground">{run.hallucinatedCitationCount}</td>
                        <td className="py-1 pr-2 text-right text-foreground">{run.redRecall != null ? `${(run.redRecall * 100).toFixed(0)}%` : 'n/a'}</td>
                        <td className="py-1 pr-2 text-right">
                          {run.passedGate
                            ? <CheckCircle className="size-3.5 text-[var(--c3-style-basic-fg-success)] inline" />
                            : <XCircle className="size-3.5 text-[var(--c3-style-basic-fg-danger)] inline" />}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {activeTab === 'usage' && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-foreground">Token Usage &amp; Guardrails</h2>
              <button
                type="button"
                onClick={refreshUsage}
                disabled={usageLoading}
                className="px-3 py-1.5 rounded-xs border border-border text-foreground text-sm font-medium hover:bg-muted disabled:opacity-50 flex items-center gap-1.5"
              >
                {usageLoading && <Loader2 className="size-3.5 animate-spin" />}
                Refresh
              </button>
            </div>
            <div className="rounded-sm border border-[var(--c3-style-basic-border-accent)] bg-[var(--c3-style-basic-bg-accent-subtle)] px-4 py-3 mb-4">
              <p className="text-sm text-foreground">
                Every call to the Router, Housing Match, Lease Chat, and Lease Review agents is
                checked against a per-student daily quota and an input-length cap (see{' '}
                <code>UsageGuard</code>) before any LLM call runs, and its real token usage is
                logged here on <code>LwAgentRun.tokenCount</code> — so a runaway script or an
                oversized upload shows up as a number below, not a surprise bill.
              </p>
            </div>
            {usageLoading && !usage24h ? (
              <div className="text-center py-8 text-muted-foreground">Loading usage…</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <UsageSummaryCard title="Last 24 hours" summary={usage24h} />
                <UsageSummaryCard title="All time" summary={usageAllTime} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function UsageSummaryCard({ title, summary }: { title: string; summary: AgentUsageSummary | null }) {
  const byAgentType: AgentUsageByType[] = summary?.byAgentTypeJson ? JSON.parse(summary.byAgentTypeJson) : [];
  return (
    <div className="rounded-sm border border-border bg-card p-4">
      <h3 className="text-sm font-semibold text-foreground mb-3">{title}</h3>
      {!summary ? (
        <p className="text-sm text-muted-foreground">No data yet.</p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2 mb-3">
            <StatTile label="Agent runs" value={`${summary.totalRuns}`} good />
            <StatTile label="Total tokens" value={summary.totalTokens.toLocaleString()} good />
            <StatTile
              label="Quota rejections"
              value={`${summary.quotaRejections}`}
              good={summary.quotaRejections === 0}
            />
            <StatTile label="Latency p50" value={summary.latencyP50Ms != null ? `${summary.latencyP50Ms}ms` : 'n/a'} good />
            <StatTile label="Latency p95" value={summary.latencyP95Ms != null ? `${summary.latencyP95Ms}ms` : 'n/a'} good />
            <StatTile label="Active students" value={`${summary.activeStudentCount}`} good />
          </div>
          {byAgentType.length === 0 ? (
            <p className="text-xs text-muted-foreground">No agent activity in this window.</p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-muted-foreground border-b border-border">
                  <th className="py-1 pr-2 font-medium">Agent</th>
                  <th className="py-1 pr-2 font-medium text-right">Runs</th>
                  <th className="py-1 pr-2 font-medium text-right">Tokens</th>
                </tr>
              </thead>
              <tbody>
                {byAgentType.map((row) => (
                  <tr key={row.agentType} className="border-b border-border/50 last:border-0">
                    <td className="py-1 pr-2 font-mono text-foreground">{row.agentType}</td>
                    <td className="py-1 pr-2 text-right text-muted-foreground">{row.runCount}</td>
                    <td className="py-1 pr-2 text-right text-foreground">{row.tokenCount.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
}

function StatTile({ label, value, good }: { label: string; value: string; good: boolean }) {
  return (
    <div className="rounded-sm border border-border bg-muted p-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`text-lg font-bold ${good ? 'text-[var(--c3-style-basic-fg-success)]' : 'text-[var(--c3-style-basic-fg-danger)]'}`}>
        {value}
      </div>
    </div>
  );
}

function StatusIcon({ status }: { status: DataSourceStatus['status'] }) {
  if (status === 'OK' || status === 'SAMPLE') {
    return <CheckCircle className="size-4 text-[var(--c3-style-basic-fg-success)]" />;
  }
  if (status === 'NEEDS_KEY') {
    return <AlertTriangle className="size-4 text-[var(--c3-style-basic-fg-warning)]" />;
  }
  return <XCircle className="size-4 text-[var(--c3-style-basic-fg-danger)]" />;
}

function DataSourceRow({ source }: { source: DataSourceStatus }) {
  const bgClass = source.status === 'OK' || source.status === 'SAMPLE'
    ? 'border-border'
    : source.status === 'NEEDS_KEY'
    ? 'border-[var(--c3-style-basic-border-warning)]'
    : 'border-[var(--c3-style-basic-border-danger)]';

  return (
    <div className={`rounded-sm border ${bgClass} bg-card p-3`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <StatusIcon status={source.status} />
          <span className="font-medium text-foreground text-sm">{source.name}</span>
          <span className={`text-xs font-medium px-1.5 py-0.5 rounded-xs border ${
            source.status === 'OK' ? 'bg-[var(--c3-style-basic-bg-success-subtle)] text-[var(--c3-style-basic-fg-success)] border-[var(--c3-style-basic-border-success)]'
            : source.status === 'SAMPLE' ? 'bg-muted text-muted-foreground border-border'
            : source.status === 'NEEDS_KEY' ? 'bg-[var(--c3-style-basic-bg-warning-subtle)] text-[var(--c3-style-basic-fg-warning)] border-[var(--c3-style-basic-border-warning)]'
            : 'bg-[var(--c3-style-basic-bg-danger-subtle)] text-[var(--c3-style-basic-fg-danger)] border-[var(--c3-style-basic-border-danger)]'
          }`}>
            {source.status}
          </span>
        </div>
        {source.latency && (
          <span className="text-xs text-muted-foreground shrink-0">{source.latency}</span>
        )}
      </div>
      {source.sampleRecord && (
        <p className="text-xs text-muted-foreground mt-1 ml-6">{source.sampleRecord}</p>
      )}
      <p className="text-xs text-muted-foreground mt-1 ml-6 flex items-center gap-1">
        <ArrowRight className="size-3 shrink-0" /> {source.nextAction}
      </p>
    </div>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
  const cfg: Record<string, { icon: ReactNode; label: string; fg: string }> = {
    red: { icon: <CircleAlert className="size-3.5" />, label: 'Unenforceable', fg: 'text-[var(--c3-style-basic-fg-danger)]' },
    yellow: { icon: <AlertTriangle className="size-3.5" />, label: 'Advisory', fg: 'text-[var(--c3-style-basic-fg-warning)]' },
    missing: { icon: <FileWarning className="size-3.5" />, label: 'Missing', fg: 'text-muted-foreground' },
  };
  const entry = cfg[severity];
  if (!entry) return <span className="text-sm text-muted-foreground">{severity}</span>;
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${entry.fg}`}>
      {entry.icon}
      {entry.label}
    </span>
  );
}

function VerificationStatus({ status }: { status?: string }) {
  if (!status || status === 'n/a') {
    return <span className="text-xs text-muted-foreground">n/a</span>;
  }
  if (status === 'verified') {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-[var(--c3-style-basic-fg-success)]">
        <CheckCircle className="size-3" /> Verified
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs text-[var(--c3-style-basic-fg-warning)]">
      <AlertTriangle className="size-3" /> {status.replace(/_/g, ' ')}
    </span>
  );
}
