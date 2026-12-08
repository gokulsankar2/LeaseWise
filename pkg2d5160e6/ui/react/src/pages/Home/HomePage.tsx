import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, FileText, MapPin, TrendingUp, Shield, Clock, ExternalLink } from 'lucide-react';

export function HomePage() {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col min-h-full bg-background">
      {/* Header */}
      <div className="px-8 py-10 border-b border-border bg-card">
        <div className="max-w-4xl">
          <div className="flex items-center gap-3 mb-2">
            <div className="size-9 rounded-sm bg-primary flex items-center justify-center text-primary-foreground font-bold">
              LW
            </div>
            <h1 className="text-3xl font-bold text-foreground">LeaseWise</h1>
          </div>
          <p className="text-lg text-muted-foreground mt-2">
            Find the right apartment, check your lease for red flags, and plan your commute —
            all in one place for U-M Ann Arbor students.
          </p>
        </div>
      </div>

      {/* Main feature cards */}
      <div className="px-8 py-8 max-w-5xl">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
          Get Started
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FeatureCard
            icon={<Search className="size-6 text-primary" />}
            title="Find Housing"
            description="Search apartments by budget, roommates, and amenities. Get a ranked list that includes commute time and lease risk — not just rent."
            action="Search listings"
            onClick={() => navigate('/housing')}
          />
          <FeatureCard
            icon={<FileText className="size-6 text-primary" />}
            title="Check My Lease"
            description="Upload your lease PDF. Our AI checks every clause against Michigan law and flags anything unfair or unenforceable — with citations."
            action="Analyze a lease"
            onClick={() => navigate('/lease')}
          />
          <FeatureCard
            icon={<MapPin className="size-6 text-primary" />}
            title="Plan My Commute"
            description="Import your class schedule and see exact leave-by times, go-home windows, and weekly commute hours for any address."
            action="Plan commute"
            onClick={() => navigate('/commute')}
          />
        </div>
      </div>

      {/* Why it matters */}
      <div className="px-8 py-6 max-w-5xl">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
          Why LeaseWise Matters
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard
            icon={<Shield className="size-5 text-[var(--c3-style-basic-fg-warning)]" />}
            stat="8–12 months"
            label="before move-in"
            description="Most Ann Arbor students sign leases months before they know their class schedule."
          />
          <StatCard
            icon={<TrendingUp className="size-5 text-[var(--c3-style-basic-fg-success)]" />}
            stat="$0 on campus"
            label="housing guaranteed"
            description="U-M does not guarantee on-campus housing for returning students."
          />
          <StatCard
            icon={<Clock className="size-5 text-[var(--c3-style-basic-fg-accent)]" />}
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

interface FeatureCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action: string;
  onClick: () => void;
}

function FeatureCard({ icon, title, description, action, onClick }: FeatureCardProps) {
  return (
    <div className="flex flex-col rounded-sm border border-border bg-card p-5 gap-3 hover:border-[var(--c3-style-basic-border-accent)] transition-colors cursor-pointer"
         onClick={onClick}
         role="button"
         tabIndex={0}
         onKeyDown={(e) => e.key === 'Enter' && onClick()}
    >
      <div>{icon}</div>
      <div>
        <h3 className="font-semibold text-foreground mb-1">{title}</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
      </div>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onClick(); }}
        className="mt-auto text-sm font-medium text-primary hover:underline self-start"
      >
        {action} →
      </button>
    </div>
  );
}

interface StatCardProps {
  icon: React.ReactNode;
  stat: string;
  label: string;
  description: string;
}

function StatCard({ icon, stat, label, description }: StatCardProps) {
  return (
    <div className="rounded-sm border border-border bg-card p-4">
      <div className="flex items-center gap-2 mb-2">
        {icon}
        <div>
          <div className="font-semibold text-foreground text-sm">{stat}</div>
          <div className="text-xs text-muted-foreground">{label}</div>
        </div>
      </div>
      <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
    </div>
  );
}
