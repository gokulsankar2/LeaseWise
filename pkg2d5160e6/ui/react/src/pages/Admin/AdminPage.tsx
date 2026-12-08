import { useState, useEffect, useCallback } from 'react';
import { Database, Shield, Activity, BookOpen, CheckCircle, AlertTriangle, XCircle, MapPin, Key, Loader2 } from 'lucide-react';
import { c3Call } from '@/c3Action';
import { useErrorBoundary } from '@/components/ErrorBoundary/ErrorBoundaryContext';
import type { LeaseRule, FetchResult } from '@/Interfaces';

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
    sampleRecord: 'Verified: 530 S State St → 42.275, -83.741 (matches seed within 5m)',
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

export function AdminPage() {
  const { reportError } = useErrorBoundary();
  const [rules, setRules] = useState<LeaseRule[]>([]);
  const [rulesLoading, setRulesLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'sources' | 'rules' | 'evals'>('sources');

  const [routesConfigured, setRoutesConfigured] = useState<boolean | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [savingKey, setSavingKey] = useState(false);
  const [keyMessage, setKeyMessage] = useState<string | null>(null);

  const [backfillRunning, setBackfillRunning] = useState(false);
  const [backfillResult, setBackfillResult] = useState<BackfillResult | null>(null);

  const refreshRoutesStatus = useCallback(async () => {
    try {
      const configured: boolean = await c3Call('GoogleRoutesConfig', 'isConfigured', null, []);
      setRoutesConfigured(configured);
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
    return () => { cancelled = true; };
  }, [reportError, refreshRoutesStatus]);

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
            <div className="mt-4 rounded-sm border border-border bg-muted px-4 py-3">
              <p className="text-xs text-muted-foreground">
                <Shield className="size-3 inline mr-1" />
                API keys are stored in the platform secret store. Never enter keys in chat — use
                the secure fields below, which send the value directly to the backend.
              </p>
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
          </div>
        )}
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
      <p className="text-xs text-muted-foreground mt-1 ml-6">
        → {source.nextAction}
      </p>
    </div>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
  const map: Record<string, string> = {
    red: '🔴 Unenforceable',
    yellow: '🟡 Advisory',
    missing: '⚠️ Missing',
  };
  return <span className="text-sm">{map[severity] ?? severity}</span>;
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
