import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, FileText, MapPin, TrendingUp, Shield, Clock, ExternalLink, ArrowRight } from 'lucide-react';
import { RouterChat } from '@/components/RouterChat/RouterChat';
import { c3Call } from '@/c3Action';
import { useErrorBoundary } from '@/components/ErrorBoundary/ErrorBoundaryContext';
import type { LeaseFinding, FetchResult } from '@/Interfaces';

const DEMO_STUDENT_ID = 'seed_student_judge_demo';

interface LiveStats {
  listingCount: number;
  ruleCount: number;
  buildingCount: number;
  redCount: number;
  advisoryCount: number;
  missingCount: number;
  clauseCount: number;
}

export function HomePage() {
  const navigate = useNavigate();
  const { reportError } = useErrorBoundary();
  const [stats, setStats] = useState<LiveStats | null>(null);

  useEffect(() => {
    let cancelled = false;
    const fetchStats = async () => {
      try {
        const [listings, rules, buildings, docs]: [FetchResult<unknown>, FetchResult<unknown>, FetchResult<unknown>, FetchResult<{ id: string; processingStatus?: string }>] = await Promise.all([
          c3Call('LwListing', 'fetch', null, [{ limit: 500, include: 'id' }]),
          c3Call('LeaseRule', 'fetch', null, [{ limit: 500, include: 'id' }]),
          c3Call('LwCampusBuilding', 'fetch', null, [{ limit: 500, include: 'id' }]),
          c3Call('LeaseDocument', 'fetch', null, [{
            filter: `student == "${DEMO_STUDENT_ID}"`, limit: 20, include: 'id, processingStatus',
          }]),
        ]);
        const completeDocs = (docs.objs || []).filter((d) => d.processingStatus === 'complete');
        let redCount = 0;
        let advisoryCount = 0;
        let missingCount = 0;
        let clauseCount = 0;
        if (completeDocs.length > 0) {
          const docId = completeDocs[0].id;
          const [findings, clauses]: [FetchResult<LeaseFinding>, FetchResult<unknown>] = await Promise.all([
            c3Call('LeaseFinding', 'fetch', null, [{ filter: `leaseDocument == "${docId}"`, limit: 200, include: 'label' }]),
            c3Call('LeaseClause', 'fetch', null, [{ filter: `leaseDocument == "${docId}"`, limit: 500, include: 'id' }]),
          ]);
          (findings.objs || []).forEach((f) => {
            if (f.label === 'likely_unenforceable') redCount++;
            else if (f.label === 'advisory') advisoryCount++;
            else if (f.label === 'missing_required') missingCount++;
          });
          clauseCount = clauses.count ?? 0;
        }
        if (!cancelled) {
          setStats({
            listingCount: listings.count ?? 0,
            ruleCount: rules.count ?? 0,
            buildingCount: buildings.count ?? 0,
            redCount, advisoryCount, missingCount, clauseCount,
          });
        }
      } catch (err) {
        if (!cancelled) reportError(err as Error);
      }
    };
    fetchStats();
    return () => { cancelled = true; };
  }, [reportError]);

  return (
    <div className="flex flex-col min-h-full bg-background">
      {/* Header */}
      <div className="px-8 py-10 border-b border-border bg-card">
        <div className="max-w-4xl">
          <div className="flex items-center gap-3 mb-3">
            <div className="size-11 rounded-sm bg-primary flex items-center justify-center text-primary-foreground font-bold text-lg">
              LW
            </div>
            <h1 className="text-3xl font-bold text-foreground tracking-tight">LeaseWise</h1>
          </div>
          <p className="text-lg text-muted-foreground mt-2 max-w-2xl leading-relaxed">
            Find the right apartment, check your lease for red flags, and plan your commute —
            all in one place for U-M Ann Arbor students.
          </p>
        </div>
      </div>

      {/* Unified Assistant — single chat box across all three specialists */}
      <div className="px-8 py-6 max-w-5xl w-full">
        <RouterChat />
      </div>

      {/* Live stats — real counts from the backend, not placeholders */}
      <div className="px-8 max-w-5xl w-full">
        <LiveStatsBar stats={stats} />
      </div>

      {/* Main feature cards */}
      <div className="px-8 py-8 max-w-5xl">
        <SectionLabel>Get Started</SectionLabel>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FeatureCard
            icon={<Search className="size-5" />}
            title="Find Housing"
            description="Search apartments by budget, roommates, and amenities. Get a ranked list that includes commute time and lease risk — not just rent."
            action="Search listings"
            onClick={() => navigate('/housing')}
          />
          <FeatureCard
            icon={<FileText className="size-5" />}
            title="Check My Lease"
            description="Upload your lease PDF. Our AI checks every clause against Michigan law and flags anything unfair or unenforceable — with citations."
            action="Analyze a lease"
            onClick={() => navigate('/lease')}
          />
          <FeatureCard
            icon={<MapPin className="size-5" />}
            title="Plan My Commute"
            description="Import your class schedule and see exact leave-by times, go-home windows, and weekly commute hours for any address."
            action="Plan commute"
            onClick={() => navigate('/commute')}
          />
        </div>
      </div>

      {/* Why it matters */}
      <div className="px-8 py-6 max-w-5xl">
        <SectionLabel>Why LeaseWise Matters</SectionLabel>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard
            icon={<Shield className="size-5" />}
            appearance="warning"
            stat="8–12 months"
            label="before move-in"
            description="Most Ann Arbor students sign leases months before they know their class schedule."
          />
          <StatCard
            icon={<TrendingUp className="size-5" />}
            appearance="success"
            stat="$0 on campus"
            label="housing guaranteed"
            description="U-M does not guarantee on-campus housing for returning students."
          />
          <StatCard
            icon={<Clock className="size-5" />}
            appearance="accent"
            stat="Commute + lease risk"
            label="can outweigh rent savings"
            description="A cheaper apartment that costs 5+ hours of commuting per week is rarely the better deal."
          />
        </div>
      </div>

      {/* Legal disclaimer */}
      <div className="px-8 py-4 max-w-5xl">
        <div className="rounded-sm border border-border bg-muted px-4 py-3">
          <p className="text-sm text-muted-foreground">
            <strong className="text-foreground">Legal notice:</strong> LeaseWise provides lease
            triage, not legal advice. Every finding cites its statute or ordinance, or is labeled
            &ldquo;advisory, not a legal violation.&rdquo; For serious lease issues, contact{' '}
            <a
              href="https://studentlegalservices.umich.edu/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline inline-flex items-center gap-1"
            >
              U-M Student Legal Services
              <ExternalLink className="size-3" />
            </a>
            {' '}(free for eligible students).
          </p>
        </div>
      </div>

      {/* Sample data notice */}
      <div className="px-8 py-4 max-w-5xl">
        <div className="rounded-sm border border-[var(--c3-style-basic-border-accent)] bg-[var(--c3-style-basic-bg-accent-subtle)] px-4 py-3">
          <p className="text-sm text-foreground">
            <strong>Demo mode:</strong> Current listings and commute data are labeled{' '}
            <span className="inline-flex items-center rounded-xs px-1.5 py-0.5 text-xs font-medium bg-muted text-muted-foreground border border-border">
              SAMPLE
            </span>{' '}
            and are synthetic. Connect live data sources on the{' '}
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="text-primary hover:underline font-medium"
            >
              Admin
            </button>{' '}
            page to ingest real listings and transit data.
          </p>
        </div>
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <span className="h-3 w-1 rounded-full bg-primary" />
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
        {children}
      </h2>
    </div>
  );
}

interface FeatureCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action: string;
  onClick: () => void;
}

function FeatureCard({ icon, title, description, action, onClick }: FeatureCardProps) {
  return (
    <div
      className="group flex flex-col rounded-sm border border-border bg-card p-5 gap-3 hover:border-[var(--c3-style-basic-border-accent)] hover:bg-[var(--c3-style-basic-bg-hover)] transition-colors cursor-pointer"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
    >
      <div className="size-10 rounded-sm bg-[var(--c3-style-basic-bg-accent-subtle)] text-[var(--c3-style-basic-fg-accent)] flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div>
        <h3 className="font-semibold text-foreground mb-1">{title}</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
      </div>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onClick(); }}
        className="mt-auto text-sm font-medium text-primary inline-flex items-center gap-1 self-start group-hover:gap-1.5 transition-[gap]"
      >
        {action}
        <ArrowRight className="size-3.5" />
      </button>
    </div>
  );
}

interface StatCardProps {
  icon: React.ReactNode;
  appearance: 'warning' | 'success' | 'accent';
  stat: string;
  label: string;
  description: string;
}

const STAT_CARD_APPEARANCE: Record<StatCardProps['appearance'], { bg: string; fg: string }> = {
  warning: { bg: 'bg-[var(--c3-style-basic-bg-warning-subtle)]', fg: 'text-[var(--c3-style-basic-fg-warning)]' },
  success: { bg: 'bg-[var(--c3-style-basic-bg-success-subtle)]', fg: 'text-[var(--c3-style-basic-fg-success)]' },
  accent: { bg: 'bg-[var(--c3-style-basic-bg-accent-subtle)]', fg: 'text-[var(--c3-style-basic-fg-accent)]' },
};

function StatCard({ icon, appearance, stat, label, description }: StatCardProps) {
  const { bg, fg } = STAT_CARD_APPEARANCE[appearance];
  return (
    <div className="rounded-sm border border-border bg-card p-4">
      <div className="flex items-center gap-2.5 mb-2">
        <div className={`size-8 rounded-sm ${bg} ${fg} flex items-center justify-center shrink-0`}>
          {icon}
        </div>
        <div>
          <div className="font-semibold text-foreground text-sm leading-tight">{stat}</div>
          <div className="text-xs text-muted-foreground">{label}</div>
        </div>
      </div>
      <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
    </div>
  );
}

function LiveStatsBar({ stats }: { stats: LiveStats | null }) {
  if (!stats) {
    return (
      <div className="rounded-sm border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
        Loading live stats from the backend…
      </div>
    );
  }

  const chips: { label: string; value: string }[] = [
    { label: 'apartments scored', value: `${stats.listingCount}` },
    { label: 'buildings geocoded', value: `${stats.buildingCount}` },
    { label: 'Michigan & Ann Arbor lease rules checked against every clause', value: `${stats.ruleCount}` },
  ];
  if (stats.clauseCount > 0) {
    chips.push({
      label: `clauses analyzed in the sample uploaded lease \u2014 ${stats.redCount} likely-unenforceable, ${stats.advisoryCount} advisory, ${stats.missingCount} missing disclosures`,
      value: `${stats.clauseCount}`,
    });
  }

  return (
    <div className="rounded-sm border border-border bg-card px-4 py-3">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
        {chips.map((c) => (
          <div key={c.label} className="flex items-baseline gap-1.5">
            <span className="text-lg font-bold text-primary">{c.value}</span>
            <span className="text-xs text-muted-foreground">{c.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
