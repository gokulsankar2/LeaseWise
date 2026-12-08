import { useState, useEffect, useCallback } from 'react';
import {
  MapPin, Clock, CheckCircle, XCircle, AlertTriangle, Calendar, Loader2, Download, ArrowRight,
} from 'lucide-react';
import { c3Call } from '@/c3Action';
import { useErrorBoundary } from '@/components/ErrorBoundary/ErrorBoundaryContext';
import type {
  LwCampusBuilding, LwSchedule, LwListing, LwCommuteProfile,
  CommuteTripPlan, CommuteGapAnalysis, CommuteTightTransfer, FetchResult,
} from '@/Interfaces';

const DAY_LABELS: Record<string, string> = {
  MO: 'Monday', TU: 'Tuesday', WE: 'Wednesday', TH: 'Thursday', FR: 'Friday',
};
const DAY_ORDER = ['MO', 'TU', 'WE', 'TH', 'FR'];
const DEMO_STUDENT_ID = 'seed_student_judge_demo';

export function PlanMyCommutePage() {
  const { reportError } = useErrorBoundary();
  const [buildings, setBuildings] = useState<LwCampusBuilding[]>([]);
  const [schedules, setSchedules] = useState<LwSchedule[]>([]);
  const [listings, setListings] = useState<LwListing[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedListingId, setSelectedListingId] = useState<string>('');
  const [computing, setComputing] = useState(false);
  const [profile, setProfile] = useState<LwCommuteProfile | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const fetchData = async () => {
      try {
        setLoading(true);
        const [bResult, sResult, lResult] = await Promise.all([
          c3Call('LwCampusBuilding', 'fetch', null, [{
            limit: 30,
            offset: 0,
            order: 'campus',
            include: 'id, buildingCode, buildingName, address, campus, lat, lng, coordQuality, pendingReview, provenance',
          }]) as Promise<FetchResult<LwCampusBuilding>>,
          c3Call('LwSchedule', 'fetch', null, [{
            limit: 10,
            offset: 0,
            include: 'id, termName, termStart, termEnd, timezone, provenance, meetings.id, meetings.courseLabel, meetings.daysOfWeek, meetings.startTime, meetings.endTime, meetings.building.buildingCode, meetings.building.buildingName, meetings.building.campus, meetings.room',
          }]) as Promise<FetchResult<LwSchedule>>,
          c3Call('LwListing', 'fetch', null, [{
            limit: 10,
            offset: 0,
            order: 'zoneId',
            include: 'id, title, addressDisplay, zoneId, rentPerPersonMonthly, displayBadge',
          }]) as Promise<FetchResult<LwListing>>,
        ]);
        if (!cancelled) {
          setBuildings(bResult.objs || []);
          setSchedules(sResult.objs || []);
          setListings(lResult.objs || []);
          if (lResult.objs && lResult.objs.length > 0) {
            setSelectedListingId(lResult.objs[0].id);
          }
        }
      } catch (err) {
        if (!cancelled) reportError(err as Error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchData();
    return () => { cancelled = true; };
  }, [reportError]);

  const handleCompute = useCallback(async () => {
    if (!selectedListingId) return;
    setComputing(true);
    try {
      const result: LwCommuteProfile = await c3Call('CommuteCalculator', 'computeForStudentAndListing', null, [
        DEMO_STUDENT_ID, selectedListingId, null, null,
      ]);
      setProfile(result);
    } catch (err) {
      reportError(err as Error);
    } finally {
      setComputing(false);
    }
  }, [selectedListingId, reportError]);

  const handleExport = async () => {
    if (!profile) return;
    setExporting(true);
    try {
      const icsContent: string = await c3Call('LwCommuteProfile', 'exportIcs', { id: profile.id, schedule: profile.schedule, tripPlansJson: profile.tripPlansJson });
      const blob = new Blob([icsContent], { type: 'text/calendar' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'leasewise-commute.ics';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      reportError(err as Error);
    } finally {
      setExporting(false);
    }
  };

  const demoSchedule = schedules.find((s) => s.provenance === 'sample_seed');
  const centralBuildings = buildings.filter((b) => b.campus === 'Central');
  const northBuildings = buildings.filter((b) => b.campus === 'North');

  const tripPlans: CommuteTripPlan[] = profile?.tripPlansJson ? JSON.parse(profile.tripPlansJson) : [];
  const gapAnalyses: CommuteGapAnalysis[] = profile?.gapAnalysisJson ? JSON.parse(profile.gapAnalysisJson) : [];
  const tightTransfers: CommuteTightTransfer[] = profile?.tightTransfersJson ? JSON.parse(profile.tightTransfersJson) : [];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-8 py-5 border-b border-border bg-card">
        <h1 className="text-2xl font-bold text-foreground">Plan My Commute</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Pick a listing to see leave-by times, go-home windows, and weekly commute hours for the
          demo student&apos;s schedule.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-8 py-6 max-w-5xl">
        {loading ? (
          <div className="text-center py-8 text-muted-foreground">Loading commute data…</div>
        ) : (
          <div className="space-y-6">
            {/* Compute panel */}
            <div className="rounded-sm border border-border bg-card p-4">
              <div className="flex items-center gap-2 mb-3">
                <Clock className="size-4 text-primary" />
                <h2 className="text-sm font-semibold text-foreground">Compute My Commute</h2>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="listing-select" className="sr-only">Listing</label>
                <select
                  id="listing-select"
                  value={selectedListingId}
                  onChange={(e) => setSelectedListingId(e.target.value)}
                  className="flex-1 rounded-xs border border-input bg-background text-foreground text-sm px-2 py-1.5"
                >
                  {listings.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title} — {l.zoneId} (${l.rentPerPersonMonthly}/mo)
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleCompute}
                  disabled={computing || !selectedListingId}
                  className="px-3 py-1.5 rounded-xs bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5 shrink-0"
                >
                  {computing && <Loader2 className="size-3.5 animate-spin" />}
                  Compute commute
                </button>
              </div>
            </div>

            {/* Results */}
            {profile && (
              <div className="space-y-4">
                {/* Totals + data tier */}
                <div className="flex items-center gap-3">
                  <div className="rounded-sm border border-border bg-card px-4 py-3 flex-1">
                    <div className="text-xs text-muted-foreground">Weekly commute</div>
                    <div className="text-xl font-bold text-foreground">
                      {profile.weeklyCommuteMinutes ? (profile.weeklyCommuteMinutes / 60).toFixed(1) : '0'}h
                    </div>
                  </div>
                  <div className="rounded-sm border border-border bg-card px-4 py-3 flex-1">
                    <div className="text-xs text-muted-foreground">Semester commute</div>
                    <div className="text-xl font-bold text-foreground">
                      {profile.semesterCommuteHours?.toFixed(0) ?? '0'}h
                    </div>
                  </div>
                  <DataTierBadge tier={profile.dataTier ?? 'fallback'} large />
                  <button
                    type="button"
                    onClick={handleExport}
                    disabled={exporting}
                    className="px-3 py-2 rounded-xs border border-border text-foreground text-sm font-medium hover:bg-muted disabled:opacity-50 flex items-center gap-1.5 shrink-0"
                  >
                    {exporting ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                    Export to calendar
                  </button>
                </div>

                {/* Weekly calendar */}
                <div>
                  <h3 className="text-sm font-semibold text-foreground mb-2">Weekly Calendar</h3>
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                    {DAY_ORDER.map((day) => (
                      <DayColumn
                        key={day}
                        day={day}
                        trips={tripPlans.filter((t) => t.day === day)}
                        gaps={gapAnalyses.filter((g) => g.day === day)}
                        transfers={tightTransfers.filter((t) => t.day === day)}
                      />
                    ))}
                  </div>
                </div>

                {/* Tight transfer warnings */}
                {tightTransfers.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-2">
                      <AlertTriangle className="size-4 text-[var(--c3-style-basic-fg-warning)]" />
                      Tight-Transfer Warnings
                    </h3>
                    <div className="space-y-2">
                      {tightTransfers.map((t, i) => (
                        <div key={i} className="rounded-sm border border-[var(--c3-style-basic-border-warning)] bg-[var(--c3-style-basic-bg-warning-subtle)] px-3 py-2 text-sm">
                          <strong>{DAY_LABELS[t.day]}:</strong> {t.fromCourse} <ArrowRight className="size-3 inline" /> {t.toCourse} has only{' '}
                          {t.availableMinutes} min, but transfer takes ~{t.estimatedTransitMinutes} min
                          — estimated <strong>{t.missRatePct}%</strong> miss rate.{' '}
                          <DataTierBadge tier={t.dataTier} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {!profile && (
              <div className="rounded-sm border border-[var(--c3-style-basic-border-accent)] bg-[var(--c3-style-basic-bg-accent-subtle)] px-4 py-3">
                <p className="text-sm text-foreground">
                  Select a listing above and click <strong>Compute commute</strong> to see
                  leave-by times, go-home windows, and weekly/semester totals for the demo
                  student&apos;s Winter 2027 schedule.
                </p>
              </div>
            )}

            {/* Demo schedule */}
            {demoSchedule && (
              <div>
                <h2 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Calendar className="size-4" />
                  Demo Schedule: {demoSchedule.termName}
                  <span className="inline-flex items-center rounded-xs px-1.5 py-0.5 text-xs font-medium bg-muted text-muted-foreground border border-border">
                    SAMPLE
                  </span>
                </h2>
                <div className="rounded-sm border border-border bg-card overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted">
                        <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Course</th>
                        <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Days</th>
                        <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Time</th>
                        <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Building</th>
                        <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Campus</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(demoSchedule.meetings || []).map((m) => (
                        <tr key={m.id} className="border-b border-border last:border-0">
                          <td className="px-3 py-2 font-medium text-foreground">{m.courseLabel}</td>
                          <td className="px-3 py-2 text-muted-foreground">{m.daysOfWeek}</td>
                          <td className="px-3 py-2 text-muted-foreground">{m.startTime}–{m.endTime}</td>
                          <td className="px-3 py-2 text-muted-foreground">
                            {m.building?.buildingCode ?? '—'} {m.room && `Rm ${m.room}`}
                          </td>
                          <td className="px-3 py-2 text-muted-foreground">
                            <CampusBadge campus={m.building?.campus} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Buildings */}
            <div>
              <h2 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <MapPin className="size-4" />
                Campus Buildings ({buildings.length} loaded)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <BuildingGroup campus="Central" buildings={centralBuildings} />
                <BuildingGroup campus="North" buildings={northBuildings} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function DayColumn({ day, trips, gaps, transfers }: {
  day: string;
  trips: CommuteTripPlan[];
  gaps: CommuteGapAnalysis[];
  transfers: CommuteTightTransfer[];
}) {
  const toClass = trips.filter((t) => t.kind === 'to_class');
  const toHome = trips.filter((t) => t.kind === 'to_home');
  const hasTightTransfer = transfers.length > 0;

  if (toClass.length === 0 && toHome.length === 0) {
    return (
      <div className="rounded-sm border border-border bg-muted p-2 opacity-50">
        <div className="text-xs font-semibold text-muted-foreground mb-1">{DAY_LABELS[day]}</div>
        <div className="text-xs text-muted-foreground">No classes</div>
      </div>
    );
  }

  return (
    <div className="rounded-sm border border-border bg-card p-2 space-y-1.5">
      <div className="text-xs font-semibold text-foreground mb-1 flex items-center gap-1">
        {DAY_LABELS[day]}
        {hasTightTransfer && <AlertTriangle className="size-3 text-[var(--c3-style-basic-fg-warning)]" />}
      </div>
      {toClass.map((t) => (
        <div key={t.meetingId + '-class'} className="rounded-xs bg-[var(--c3-style-basic-bg-accent-subtle)] px-2 py-1">
          <div className="text-xs font-medium text-foreground truncate">{t.courseLabel}</div>
          <div className="text-xs text-[var(--c3-style-basic-fg-accent)] font-semibold">
            Leave {t.leaveByTime}
          </div>
          <div className="text-xs text-muted-foreground">{t.classStartTime}</div>
          <DataTierBadge tier={t.dataTier} />
        </div>
      ))}
      {gaps.map((g, i) => (
        <div
          key={i}
          className={`rounded-xs px-2 py-1 text-xs ${
            g.decision
              ? 'bg-[var(--c3-style-basic-bg-success-subtle)] text-[var(--c3-style-basic-fg-success)]'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          {g.decision ? <CheckCircle className="size-3 inline mr-1" /> : <XCircle className="size-3 inline mr-1" />}
          {g.gapStart}–{g.gapEnd}: {g.explanation}
        </div>
      ))}
      {toHome.map((t) => (
        <div key={t.meetingId + '-home'} className="rounded-xs bg-muted px-2 py-1">
          <div className="text-xs text-muted-foreground">
            Head home ~{t.durationMinutes}min after {t.classEndTime}
          </div>
          <DataTierBadge tier={t.dataTier} />
        </div>
      ))}
    </div>
  );
}

function DataTierBadge({ tier, large }: { tier: string; large?: boolean }) {
  const colors: Record<string, string> = {
    live: 'bg-[var(--c3-style-basic-bg-success-subtle)] text-[var(--c3-style-basic-fg-success)] border-[var(--c3-style-basic-border-success)]',
    historical: 'bg-[var(--c3-style-basic-bg-accent-subtle)] text-[var(--c3-style-basic-fg-accent)] border-[var(--c3-style-basic-border-accent)]',
    scheduled: 'bg-[var(--c3-style-basic-bg-warning-subtle)] text-[var(--c3-style-basic-fg-warning)] border-[var(--c3-style-basic-border-warning)]',
    fallback: 'bg-muted text-muted-foreground border-border',
  };
  return (
    <span className={`inline-flex items-center rounded-xs px-1.5 py-0.5 font-medium border ${large ? 'text-sm' : 'text-[10px]'} ${colors[tier] ?? colors.fallback}`}>
      {tier}
    </span>
  );
}

function CampusBadge({ campus }: { campus?: string }) {
  if (!campus) return <span className="text-muted-foreground">—</span>;
  return (
    <span className={`inline-flex items-center rounded-xs px-1.5 py-0.5 text-xs font-medium border ${
      campus === 'North'
        ? 'bg-[var(--c3-style-basic-bg-accent-subtle)] text-[var(--c3-style-basic-fg-accent)] border-[var(--c3-style-basic-border-accent)]'
        : 'bg-muted text-muted-foreground border-border'
    }`}>
      {campus}
    </span>
  );
}

function BuildingGroup({ campus, buildings }: { campus: string; buildings: LwCampusBuilding[] }) {
  return (
    <div>
      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
        {campus} Campus ({buildings.length})
      </h3>
      <div className="space-y-1">
        {buildings.map((b) => (
          <div key={b.id} className="flex items-center justify-between rounded-xs border border-border bg-card px-3 py-1.5">
            <div>
              <span className="text-xs font-mono font-medium text-foreground">{b.buildingCode}</span>
              <span className="text-xs text-muted-foreground ml-2">{b.buildingName}</span>
            </div>
            <div className="flex items-center gap-1">
              {b.pendingReview && (
                <AlertTriangle className="size-3 text-[var(--c3-style-basic-fg-warning)]" />
              )}
              <span className={`text-xs ${b.coordQuality === 'geocoded' ? 'text-[var(--c3-style-basic-fg-success)]' : 'text-muted-foreground'}`}>
                {b.coordQuality}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
