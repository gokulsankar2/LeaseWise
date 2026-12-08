import {
  Route, Shield, Sparkles, Database, CheckCircle2,
  AlertTriangle, XCircle, Lock, Gauge,
} from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * ArchitecturePage — Phase 6 "one-page Architecture view" for judges
 * (02_PHASE_PROMPTS.md Phase 6, item 8). Deliberately static — no backend
 * calls — so it loads instantly and never shows a loading spinner; the
 * point is a judge can glance at it for 20 seconds and understand the
 * whole system, not watch it fetch.
 */
export function ArchitecturePage() {
  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <div className="px-8 py-5 border-b border-border bg-card">
        <h1 className="text-2xl font-bold text-foreground">Architecture</h1>
        <p className="text-sm text-muted-foreground mt-1">
          One page: the 4 agents, the data model, the external sources (and their fallbacks), and the guardrails.
        </p>
      </div>

      <div className="flex-1 p-8 max-w-5xl space-y-8">
        {/* Agents */}
        <Section title="Agents" icon={<Sparkles className="size-4" />}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <AgentCard
              name="Router (Unified Assistant)"
              trigger="Any message typed into the Home page chat box"
              calls={['HousingMatchEngine', 'LeaseChat', 'CommuteCalculator']}
              note="Classifies intent (match / lease / commute / multi_step / account_help / out_of_scope), then calls the right specialist(s) deterministically. Multi-step requests show a visible step trace."
            />
            <AgentCard
              name="Housing Match"
              trigger="NL search box on Find Housing, or a 'match' intent from the Router"
              calls={['LeaseWiseLlmClient (parse only)', 'CommuteCalculator']}
              note="Parses free text into structured filters (shown as editable chips before anything runs), then scores every eligible listing on 4 weighted components: cost, commute, lease risk, amenity fit."
            />
            <AgentCard
              name="Lease Review + Lease Chat"
              trigger="Lease upload, or a question in the Lease Chat panel / 'lease' intent from the Router"
              calls={['PiiRedactor', 'LeaseClauseSplitter', 'RuleRetriever', 'LeaseWiseLlmClient']}
              note="Redacts PII before any text reaches an LLM, classifies every clause against the 30-rule Michigan/Ann Arbor library with citations, and answers grounded follow-up questions about that one lease."
            />
            <AgentCard
              name="Commute Planner"
              trigger="'Compute commute' on Plan My Commute, or a 'commute' intent from the Router"
              calls={['RoutePlanner', 'GoogleRoutesClient / ZoneTravelFallback']}
              note="Builds leave-by times, go-home gap analysis, and tight-transfer warnings from a schedule + listing pair. Every estimate carries a dataTier (live / fallback) badge."
            />
          </div>
        </Section>

        {/* Data model */}
        <Section title="Data model" icon={<Database className="size-4" />}>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <DomainGroup
              label="Housing"
              types={['LwListing', 'LwListingSnapshot', 'LwMarketRentBenchmark', 'LwMatchRequest', 'LwMatchResult', 'LwSavedListing']}
            />
            <DomainGroup
              label="Lease"
              types={['LeaseDocument', 'LeaseClause', 'LeaseFinding', 'LeaseRule']}
            />
            <DomainGroup
              label="Commute"
              types={['LwSchedule', 'LwClassMeeting', 'LwCampusBuilding', 'LwCommuteProfile', 'ZoneTravelFallback']}
            />
            <DomainGroup
              label="Platform / Observability"
              types={['LwStudent', 'LwAgentRun', 'LwAuditEvent', 'UsageGuard']}
            />
          </div>
        </Section>

        {/* Data sources */}
        <Section title="External data sources" icon={<Route className="size-4" />}>
          <div className="rounded-sm border border-border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted text-left text-xs text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Source</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Fallback when unavailable</th>
                </tr>
              </thead>
              <tbody>
                <SourceRow name="Sample seed data (listings, buildings, rules)" status="ok" fallback="—  (this is the floor, not a fallback)" />
                <SourceRow name="Google Routes API" status="ok" fallback="Zone-based lookup, then straight-line walk estimate" />
                <SourceRow name="U.S. Census Geocoder" status="ok" fallback="OpenStreetMap Nominatim" />
                <SourceRow name="Platform default LLM" status="ok" fallback="— (always-on; optional BYO AWS Bedrock on top)" />
                <SourceRow name="RentCast API (live listings)" status="needs_key" fallback="Sample seed data" />
                <SourceRow name="HUD Fair Market Rents API" status="needs_key" fallback="Seeded FY2026 benchmarks" />
                <SourceRow name="U-M Magic Bus API" status="needs_key" fallback="Not built — commute runs on schedule + buffer" />
                <SourceRow name="TheRide GTFS / GTFS-RT" status="blocked" fallback="Not built — commute runs on schedule + buffer" />
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground mt-2">Full detail + "what to do if X is down": <code>RUNBOOK.md</code>.</p>
        </Section>

        {/* Guardrails */}
        <Section title="Guardrails" icon={<Shield className="size-4" />}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <GuardrailCard
              icon={<Lock className="size-4" />}
              title="PII redaction before any LLM call"
              detail="Names, emails, phones, addresses, unit numbers, and signatures are stripped from an uploaded lease before a single byte reaches an LLM."
            />
            <GuardrailCard
              icon={<Gauge className="size-4" />}
              title="Per-student daily quotas + size caps"
              detail="UsageGuard caps lease chat (40/day), housing search (30/day), router messages (40/day), lease uploads (5/day), question length, and upload size — enforced before any LLM call runs."
            />
            <GuardrailCard
              icon={<CheckCircle2 className="size-4" />}
              title="Accuracy deploy gate"
              detail="LeaseEvalRunner's 25 fixtures must score ≥90% accuracy with 0 hallucinated citations before a release ships. Currently 100%."
            />
            <GuardrailCard
              icon={<Shield className="size-4" />}
              title="Role-scoped ACLs"
              detail="Student / JudgeDemo / Admin roles, each with only the permissions that role needs — see metadata/Role/*.json."
            />
          </div>
        </Section>
      </div>
    </div>
  );
}

function Section({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-primary">{icon}</span>
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wide">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function AgentCard({ name, trigger, calls, note }: { name: string; trigger: string; calls: string[]; note: string }) {
  return (
    <div className="rounded-sm border border-border bg-card p-4">
      <h3 className="font-semibold text-foreground text-sm mb-1">{name}</h3>
      <p className="text-xs text-muted-foreground mb-2"><span className="font-medium text-foreground">Triggered by:</span> {trigger}</p>
      <div className="flex flex-wrap gap-1 mb-2">
        {calls.map((c) => (
          <span key={c} className="text-xs font-mono bg-muted text-muted-foreground border border-border rounded-xs px-1.5 py-0.5">{c}</span>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

function DomainGroup({ label, types }: { label: string; types: string[] }) {
  return (
    <div className="rounded-sm border border-border bg-card p-3">
      <h3 className="text-xs font-semibold text-foreground uppercase tracking-wide mb-2">{label}</h3>
      <ul className="space-y-1">
        {types.map((t) => (
          <li key={t} className="text-xs font-mono text-muted-foreground">{t}</li>
        ))}
      </ul>
    </div>
  );
}

function SourceRow({ name, status, fallback }: { name: string; status: 'ok' | 'needs_key' | 'blocked'; fallback: string }) {
  const icon = status === 'ok'
    ? <CheckCircle2 className="size-3.5 text-[var(--c3-style-basic-fg-success)]" />
    : status === 'needs_key'
      ? <AlertTriangle className="size-3.5 text-[var(--c3-style-basic-fg-warning)]" />
      : <XCircle className="size-3.5 text-[var(--c3-style-basic-fg-danger)]" />;
  return (
    <tr className="border-b border-border/50 last:border-0">
      <td className="px-3 py-2 text-foreground flex items-center gap-2">{icon} {name}</td>
      <td className="px-3 py-2 text-xs text-muted-foreground uppercase">{status.replace('_', ' ')}</td>
      <td className="px-3 py-2 text-xs text-muted-foreground">{fallback}</td>
    </tr>
  );
}

function GuardrailCard({ icon, title, detail }: { icon: ReactNode; title: string; detail: string }) {
  return (
    <div className="rounded-sm border border-border bg-card p-4 flex gap-3">
      <div className="size-8 rounded-sm bg-[var(--c3-style-basic-bg-accent-subtle)] text-[var(--c3-style-basic-fg-accent)] flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div>
        <h3 className="text-sm font-semibold text-foreground mb-0.5">{title}</h3>
        <p className="text-xs text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}
