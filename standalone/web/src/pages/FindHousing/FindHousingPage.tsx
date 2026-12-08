import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  MapPin, TrendingUp, AlertTriangle, Filter, Info, Sparkles, Loader2, X,
  ChevronDown, ChevronUp, Scale, Trophy, ExternalLink, Heart,
} from 'lucide-react';
import { c3Call } from '@/c3Action';
import type {
  LwListing, LwMatchResult, FetchResult, ParsedHousingQuery, HousingMatchFilters,
  HousingMatchWeights, HousingMatchScoreBreakdown, LwSavedListing,
} from '@/Interfaces';
import { useErrorBoundary } from '@/components/ErrorBoundary/ErrorBoundaryContext';

const DEMO_STUDENT_ID = 'seed_student_judge_demo';
const DEFAULT_WEIGHTS: HousingMatchWeights = { cost: 40, commute: 30, leaseRisk: 15, amenityFit: 15 };
const KNOWN_AMENITIES = ['parking', 'pets_allowed', 'furnished', 'air_conditioning', 'dishwasher', 'gym', 'in_unit_laundry'];
// Keep in sync with UsageGuard.MAX_NL_QUERY_CHARS (src/UsageGuard.c3typ) — the backend is the real limit, this just avoids a wasted round trip.
const MAX_NL_QUERY_CHARS = 300;

export function FindHousingPage() {
  const { reportError } = useErrorBoundary();
  const [listings, setListings] = useState<LwListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [maxBedrooms, setMaxBedrooms] = useState<number>(0);
  const [maxBudget, setMaxBudget] = useState<number>(0);

  // NL search / match state
  const [nlQuery, setNlQuery] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [filters, setFilters] = useState<HousingMatchFilters | null>(null);
  const [parsedSummary, setParsedSummary] = useState('');
  const [weights, setWeights] = useState<HousingMatchWeights>(DEFAULT_WEIGHTS);
  const [matching, setMatching] = useState(false);
  const [matchResults, setMatchResults] = useState<LwMatchResult[]>([]);
  const [noResultsSuggestion, setNoResultsSuggestion] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [expandedExplainId, setExpandedExplainId] = useState<string | null>(null);

  // Compare state
  const [compareIds, setCompareIds] = useState<string[]>([]);

  // Saved listings state: map of listingId -> LwSavedListing.id (for un-saving)
  const [savedListings, setSavedListings] = useState<Record<string, string>>({});
  const [showSavedOnly, setShowSavedOnly] = useState(false);

  const refreshSaved = useCallback(async () => {
    try {
      const result: FetchResult<LwSavedListing> = await c3Call('LwSavedListing', 'fetch', null, [{
        filter: `student == "${DEMO_STUDENT_ID}"`,
        limit: 200,
        include: 'id, listing.id',
      }]);
      const map: Record<string, string> = {};
      (result.objs || []).forEach((s) => { map[s.listing.id] = s.id; });
      setSavedListings(map);
    } catch (err) {
      reportError(err as Error);
    }
  }, [reportError]);

  useEffect(() => {
    refreshSaved();
  }, [refreshSaved]);

  const toggleSaved = async (listingId: string) => {
    const existingId = savedListings[listingId];
    try {
      if (existingId) {
        await c3Call('LwSavedListing', 'remove', { id: existingId });
        setSavedListings((prev) => {
          const next = { ...prev };
          delete next[listingId];
          return next;
        });
      } else {
        const created: LwSavedListing = await c3Call('LwSavedListing', 'create', {
          student: { id: DEMO_STUDENT_ID },
          listing: { id: listingId },
          savedAt: new Date().toISOString(),
        });
        setSavedListings((prev) => ({ ...prev, [listingId]: created.id }));
      }
    } catch (err) {
      reportError(err as Error);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const fetchListings = async () => {
      try {
        setLoading(true);
        const result: FetchResult<LwListing> = await c3Call('LwListing', 'fetch', null, [{
          limit: 50,
          offset: 0,
          order: 'rentPerPersonMonthly',
          include: 'id, externalId, title, addressDisplay, zoneId, lat, lng, bedrooms, bathrooms, rentTotalMonthly, rentPerPersonMonthly, securityDeposit, amenities, utilitiesIncluded, estUtilitiesPerPersonMonthly, leaseTermMonths, availableFrom, priceFlag, source, provenance, displayBadge, isRealListing, trueMonthlyCost',
        }]);
        if (!cancelled) setListings(result.objs || []);
      } catch (err) {
        if (!cancelled) reportError(err as Error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchListings();
    return () => { cancelled = true; };
  }, [reportError]);

  const handleParse = async () => {
    if (!nlQuery.trim()) return;
    setParsing(true);
    setParseError(null);
    try {
      const parsed: ParsedHousingQuery = await c3Call('HousingMatchEngine', 'parseNlQuery', null, [nlQuery.trim(), DEMO_STUDENT_ID]);
      setFilters(JSON.parse(parsed.parsedFiltersJson));
      setParsedSummary(parsed.summary);
      setHasSearched(false);
      setMatchResults([]);
      setNoResultsSuggestion(null);
    } catch (err) {
      // A quota/length rejection from UsageGuard is an actionable, expected
      // message — show it inline rather than tripping the app-wide
      // ErrorBoundary fallback (which would replace the whole page).
      setParseError((err as Error).message);
    } finally {
      setParsing(false);
    }
  };

  const handleRunMatch = async () => {
    if (!filters) return;
    setMatching(true);
    setParseError(null);
    try {
      const matchRequest = await c3Call('HousingMatchEngine', 'runMatch', null, [
        DEMO_STUDENT_ID, nlQuery.trim(), JSON.stringify(filters), JSON.stringify(weights),
      ]);
      // Re-fetch separately rather than trust the action's return payload for
      // nested data (same pattern as Check My Lease's findings/clauses fetch).
      const fresh = await c3Call('LwMatchRequest', 'fetch', null, [{
        filter: `id == "${matchRequest.id}"`,
        limit: 1,
        include: 'id, noResultsSuggestion',
      }]);
      const freshReq = fresh.objs?.[0];
      setNoResultsSuggestion(freshReq?.noResultsSuggestion ?? null);

      const results: FetchResult<LwMatchResult> = await c3Call('LwMatchResult', 'fetch', null, [{
        filter: `matchRequest == "${matchRequest.id}"`,
        order: 'rank',
        limit: 50,
        include: 'id, overallScore, scoreBreakdownJson, rank, passedHardFilters, listing.id, listing.externalId, listing.title, listing.addressDisplay, listing.zoneId, listing.bedrooms, listing.bathrooms, listing.rentTotalMonthly, listing.rentPerPersonMonthly, listing.amenities, listing.utilitiesIncluded, listing.leaseTermMonths, listing.availableFrom, listing.priceFlag, listing.source, listing.provenance, listing.displayBadge, listing.isRealListing, listing.trueMonthlyCost',
      }]);
      setMatchResults(results.objs || []);
      setHasSearched(true);
    } catch (err) {
      setParseError((err as Error).message);
    } finally {
      setMatching(false);
    }
  };

  const handleClearSearch = () => {
    setNlQuery('');
    setFilters(null);
    setParsedSummary('');
    setWeights(DEFAULT_WEIGHTS);
    setMatchResults([]);
    setNoResultsSuggestion(null);
    setHasSearched(false);
    setParseError(null);
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const browseFiltered = listings.filter((l) => {
    if (maxBedrooms > 0 && (l.bedrooms ?? 0) > maxBedrooms) return false;
    if (maxBudget > 0 && (l.rentPerPersonMonthly ?? 0) > maxBudget) return false;
    if (showSavedOnly && !savedListings[l.id]) return false;
    return true;
  });

  const matchResultsFiltered = showSavedOnly
    ? matchResults.filter((r) => savedListings[r.listing.id])
    : matchResults;

  const compareListings = useMemo(() => {
    const pool = hasSearched ? matchResults.map((r) => r.listing) : listings;
    return pool.filter((l) => compareIds.includes(l.id));
  }, [compareIds, hasSearched, matchResults, listings]);

  const showingResults = hasSearched;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-8 py-5 border-b border-border bg-card">
        <h1 className="text-2xl font-bold text-foreground">Find Housing</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Browse Ann Arbor apartments, or describe what you want and let the Housing Match agent rank them for you.
        </p>

        {/* NL search */}
        <div className="mt-4 flex items-center gap-2">
          <div className="relative flex-1 max-w-xl">
            <Sparkles className="size-4 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={nlQuery}
              onChange={(e) => setNlQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleParse(); }}
              placeholder='Try: "2 bedroom under $1300 with parking and in-unit laundry, close to campus"'
              maxLength={MAX_NL_QUERY_CHARS}
              className="w-full rounded-xs border border-input bg-background text-foreground text-sm pl-8 pr-2 py-2"
            />
          </div>
          <button
            type="button"
            onClick={handleParse}
            disabled={parsing || !nlQuery.trim()}
            className="px-3 py-2 rounded-xs bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            {parsing && <Loader2 className="size-3.5 animate-spin" />}
            Parse request
          </button>
          {(filters || hasSearched) && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="px-2 py-2 rounded-xs border border-border text-muted-foreground hover:bg-muted inline-flex items-center gap-1"
              title="Clear search"
              aria-label="Clear search"
            >
              <X className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowSavedOnly((v) => !v)}
            className={`px-3 py-2 rounded-xs border text-sm font-medium inline-flex items-center gap-1.5 transition-colors shrink-0 ${
              showSavedOnly
                ? 'bg-primary text-primary-foreground border-primary'
                : 'border-border text-muted-foreground hover:bg-muted'
            }`}
            title="Show only saved listings"
          >
            <Heart className={`size-3.5 ${showSavedOnly ? 'fill-current' : ''}`} />
            Saved ({Object.keys(savedListings).length})
          </button>
        </div>
        {nlQuery.length > MAX_NL_QUERY_CHARS * 0.7 && (
          <p className="mt-1 text-xs text-muted-foreground">{nlQuery.length}/{MAX_NL_QUERY_CHARS} characters</p>
        )}
        {parseError && (
          <p className="mt-2 text-sm text-[var(--c3-style-basic-fg-danger)] flex items-center gap-1.5">
            <AlertTriangle className="size-3.5 shrink-0" />
            {parseError}
          </p>
        )}

        {/* Parsed filters as editable chips + weight sliders */}
        {filters && (
          <ParsedFiltersPanel
            summary={parsedSummary}
            filters={filters}
            setFilters={setFilters}
            weights={weights}
            setWeights={setWeights}
            onRunMatch={handleRunMatch}
            matching={matching}
          />
        )}
      </div>

      <div className="flex flex-1 min-h-0">
        {/* Filters sidebar — only relevant when browsing without a search */}
        {!filters && (
          <div className="w-64 shrink-0 border-r border-border bg-card p-4 overflow-y-auto">
            <div className="flex items-center gap-2 mb-4">
              <Filter className="size-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold text-foreground">Filters</h2>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="max-bedrooms" className="text-xs font-medium text-muted-foreground block mb-1">
                  Max bedrooms
                </label>
                <select
                  id="max-bedrooms"
                  value={maxBedrooms}
                  onChange={(e) => setMaxBedrooms(Number(e.target.value))}
                  className="w-full rounded-xs border border-input bg-background text-foreground text-sm px-2 py-1.5"
                >
                  <option value={0}>Any</option>
                  <option value={1}>1</option>
                  <option value={2}>2</option>
                  <option value={3}>3</option>
                  <option value={4}>4</option>
                  <option value={5}>5+</option>
                </select>
              </div>

              <div>
                <label htmlFor="max-budget" className="text-xs font-medium text-muted-foreground block mb-1">
                  Max budget / person
                </label>
                <select
                  id="max-budget"
                  value={maxBudget}
                  onChange={(e) => setMaxBudget(Number(e.target.value))}
                  className="w-full rounded-xs border border-input bg-background text-foreground text-sm px-2 py-1.5"
                >
                  <option value={0}>Any</option>
                  <option value={800}>$800</option>
                  <option value={1000}>$1,000</option>
                  <option value={1200}>$1,200</option>
                  <option value={1500}>$1,500</option>
                  <option value={2000}>$2,000</option>
                </select>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-border">
              <p className="text-xs text-muted-foreground">
                <strong>{browseFiltered.length}</strong> of{' '}
                <strong>{listings.length}</strong> listings shown
              </p>
            </div>

            <div className="mt-4 p-3 rounded-xs bg-muted">
              <p className="text-xs text-muted-foreground">
                <Info className="size-3 inline mr-1" />
                Or type a request above and the Housing Match agent will parse it into filters + a ranked list.
              </p>
            </div>

            <div className="mt-4 p-3 rounded-xs border border-border bg-card">
              <p className="text-xs text-muted-foreground mb-1.5">
                These listings are samples. For real, current off-campus listings:
              </p>
              <a
                href="https://offcampushousing.umich.edu/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary hover:underline inline-flex items-center gap-1 font-medium"
              >
                U-M Off-Campus Housing
                <ExternalLink className="size-3" />
              </a>
            </div>
          </div>
        )}

        {/* Listings / results */}
        <div className="flex-1 overflow-y-auto p-4">
          {compareIds.length > 0 && (
            <CompareBar
              count={compareIds.length}
              listings={compareListings}
              onClear={() => setCompareIds([])}
              onRemove={toggleCompare}
            />
          )}

          {showingResults ? (
            matching ? (
              <div className="flex items-center justify-center h-48 text-muted-foreground gap-2">
                <Loader2 className="size-4 animate-spin" /> Scoring listings…
              </div>
            ) : noResultsSuggestion ? (
              <div className="rounded-sm border border-border bg-muted px-4 py-3">
                <p className="text-sm text-foreground font-medium mb-1">No listings matched every filter.</p>
                <p className="text-sm text-muted-foreground">{noResultsSuggestion}</p>
              </div>
            ) : matchResultsFiltered.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 gap-2 text-muted-foreground">
                <Heart className="size-8 opacity-30" />
                <p>No saved listings match this search.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                {matchResultsFiltered.map((r) => (
                  <RankedListingCard
                    key={r.id}
                    result={r}
                    expanded={expandedExplainId === r.id}
                    onToggleExplain={() => setExpandedExplainId(expandedExplainId === r.id ? null : r.id)}
                    compareChecked={compareIds.includes(r.listing.id)}
                    onToggleCompare={() => toggleCompare(r.listing.id)}
                    compareDisabled={compareIds.length >= 3 && !compareIds.includes(r.listing.id)}
                    saved={!!savedListings[r.listing.id]}
                    onToggleSaved={() => toggleSaved(r.listing.id)}
                  />
                ))}
              </div>
            )
          ) : loading ? (
            <div className="flex items-center justify-center h-48 text-muted-foreground">
              Loading listings…
            </div>
          ) : browseFiltered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 gap-2 text-muted-foreground">
              <MapPin className="size-8 opacity-30" />
              <p>No listings match your filters.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {browseFiltered.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  compareChecked={compareIds.includes(listing.id)}
                  onToggleCompare={() => toggleCompare(listing.id)}
                  compareDisabled={compareIds.length >= 3 && !compareIds.includes(listing.id)}
                  saved={!!savedListings[listing.id]}
                  onToggleSaved={() => toggleSaved(listing.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ParsedFiltersPanel({
  summary, filters, setFilters, weights, setWeights, onRunMatch, matching,
}: {
  summary: string;
  filters: HousingMatchFilters;
  setFilters: (f: HousingMatchFilters) => void;
  weights: HousingMatchWeights;
  setWeights: (w: HousingMatchWeights) => void;
  onRunMatch: () => void;
  matching: boolean;
}) {
  const toggleAmenity = (a: string) => {
    const has = filters.requiredAmenities.includes(a);
    setFilters({
      ...filters,
      requiredAmenities: has ? filters.requiredAmenities.filter((x) => x !== a) : [...filters.requiredAmenities, a],
    });
  };

  return (
    <div className="mt-4 rounded-sm border border-[var(--c3-style-basic-border-accent)] bg-[var(--c3-style-basic-bg-accent-subtle)] p-3">
      <p className="text-xs text-muted-foreground mb-2">
        <Sparkles className="size-3 inline mr-1 text-primary" />
        {summary}
      </p>

      {/* Editable chips */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <ChipNumberInput
          label="Max $/person"
          value={filters.maxBudgetPerPerson}
          onChange={(v) => setFilters({ ...filters, maxBudgetPerPerson: v })}
        />
        <ChipNumberInput
          label="Min BR"
          value={filters.minBedrooms}
          onChange={(v) => setFilters({ ...filters, minBedrooms: v })}
        />
        <ChipNumberInput
          label="Max BR"
          value={filters.maxBedrooms}
          onChange={(v) => setFilters({ ...filters, maxBedrooms: v })}
        />
        {KNOWN_AMENITIES.map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => toggleAmenity(a)}
            className={`text-xs rounded-xs px-2 py-1 border transition-colors ${
              filters.requiredAmenities.includes(a)
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-background text-muted-foreground border-border hover:bg-muted'
            }`}
          >
            {formatAmenity(a)}
          </button>
        ))}
      </div>

      {/* Weight sliders */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
        <WeightSlider label="Cost" value={weights.cost} onChange={(v) => setWeights({ ...weights, cost: v })} />
        <WeightSlider label="Commute" value={weights.commute} onChange={(v) => setWeights({ ...weights, commute: v })} />
        <WeightSlider label="Lease risk" value={weights.leaseRisk} onChange={(v) => setWeights({ ...weights, leaseRisk: v })} />
        <WeightSlider label="Amenity fit" value={weights.amenityFit} onChange={(v) => setWeights({ ...weights, amenityFit: v })} />
      </div>

      <button
        type="button"
        onClick={onRunMatch}
        disabled={matching}
        className="px-3 py-1.5 rounded-xs bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1.5"
      >
        {matching && <Loader2 className="size-3.5 animate-spin" />}
        Run match
      </button>
    </div>
  );
}

function ChipNumberInput({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  return (
    <label className="flex items-center gap-1.5 text-xs bg-background border border-border rounded-xs px-2 py-1">
      <span className="text-muted-foreground">{label}</span>
      <input
        type="number"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
        className="w-16 bg-transparent text-foreground outline-none"
        placeholder="any"
      />
    </label>
  );
}

function WeightSlider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-0.5">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium text-foreground">{value}</span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full"
        aria-label={`${label} weight`}
        aria-valuetext={`${value}`}
      />
    </div>
  );
}

function CompareBar({ count, listings, onClear, onRemove }: {
  count: number; listings: LwListing[]; onClear: () => void; onRemove: (id: string) => void;
}) {
  return (
    <div className="mb-4 rounded-sm border border-border bg-card p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
          <Scale className="size-4 text-primary" />
          Comparing {count} listing{count === 1 ? '' : 's'}
          {count < 2 && <span className="text-xs text-muted-foreground font-normal">(pick at least 2)</span>}
        </div>
        <button type="button" onClick={onClear} className="text-xs text-muted-foreground hover:text-foreground">
          Clear
        </button>
      </div>
      {count >= 2 && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-muted-foreground border-b border-border">
                <th className="py-1.5 pr-3 font-medium"> </th>
                {listings.map((l) => (
                  <th key={l.id} className="py-1.5 pr-3 font-medium">
                    <div className="flex items-center gap-1">
                      {l.title}
                      <button type="button" onClick={() => onRemove(l.id)} className="text-muted-foreground hover:text-foreground" aria-label={`Remove ${l.title} from comparison`}>
                        <X className="size-3" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <CompareRow label="Rent / person" listings={listings} render={(l) => `$${l.rentPerPersonMonthly?.toLocaleString()}/mo`} />
              <CompareRow label="True Monthly Cost" listings={listings} render={(l) => l.trueMonthlyCost ? `$${l.trueMonthlyCost.toLocaleString()}/mo` : '—'} />
              <CompareRow label="Bed / bath" listings={listings} render={(l) => `${l.bedrooms}BR / ${l.bathrooms}BA`} />
              <CompareRow label="Lease term" listings={listings} render={(l) => `${l.leaseTermMonths ?? '—'} mo`} />
              <CompareRow label="Price flag" listings={listings} render={(l) => l.priceFlag ? l.priceFlag.replace('_', ' ') : 'normal'} />
              <CompareRow label="Amenities" listings={listings} render={(l) => (l.amenities || '').split(',').filter(Boolean).map(formatAmenity).join(', ') || '—'} />
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function CompareRow({ label, listings, render }: { label: string; listings: LwListing[]; render: (l: LwListing) => string }) {
  return (
    <tr className="border-b border-border/50">
      <td className="py-1.5 pr-3 text-muted-foreground whitespace-nowrap">{label}</td>
      {listings.map((l) => (
        <td key={l.id} className="py-1.5 pr-3 text-foreground">{render(l)}</td>
      ))}
    </tr>
  );
}

function RankedListingCard({
  result, expanded, onToggleExplain, compareChecked, onToggleCompare, compareDisabled, saved, onToggleSaved,
}: {
  result: LwMatchResult;
  expanded: boolean;
  onToggleExplain: () => void;
  compareChecked: boolean;
  onToggleCompare: () => void;
  compareDisabled: boolean;
  saved: boolean;
  onToggleSaved: () => void;
}) {
  const listing = result.listing;
  const breakdown: HousingMatchScoreBreakdown | null = result.scoreBreakdownJson ? JSON.parse(result.scoreBreakdownJson) : null;

  return (
    <div className="rounded-sm border border-border bg-card p-4 hover:border-[var(--c3-style-basic-border-accent)] transition-colors">
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-xs px-1.5 py-0.5 text-xs font-semibold bg-primary text-primary-foreground">
            <Trophy className="size-3" /> #{result.rank}
          </span>
          <h3 className="font-medium text-foreground text-sm leading-snug">{listing.title}</h3>
        </div>
        <div className="flex gap-1 shrink-0 items-center">
          <SourceBadge badge={listing.displayBadge} />
          {listing.priceFlag && <PriceFlagBadge flag={listing.priceFlag} />}
          <SaveButton saved={saved} onToggle={onToggleSaved} />
        </div>
      </div>

      <p className="text-xs text-muted-foreground mb-3 flex items-center gap-1">
        <MapPin className="size-3" />
        {listing.addressDisplay}
      </p>

      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="rounded-xs bg-muted p-2">
          <div className="text-xs text-muted-foreground">Rent/person</div>
          <div className="font-semibold text-foreground">${listing.rentPerPersonMonthly?.toLocaleString()}/mo</div>
        </div>
        <div className="rounded-xs bg-muted p-2">
          <div className="text-xs text-muted-foreground">True Cost*</div>
          <div className="font-semibold text-foreground">{listing.trueMonthlyCost ? `$${listing.trueMonthlyCost.toLocaleString()}/mo` : '—'}</div>
        </div>
        <div className="rounded-xs bg-[var(--c3-style-basic-bg-accent-subtle)] p-2">
          <div className="text-xs text-muted-foreground">Match score</div>
          <div className="font-semibold text-[var(--c3-style-basic-fg-accent)]">{result.overallScore}/100</div>
        </div>
      </div>

      <div className="flex items-center gap-3 text-xs text-muted-foreground mb-2">
        <span>{listing.bedrooms}BR / {listing.bathrooms}BA</span>
        <span>·</span>
        <span>{listing.leaseTermMonths}-mo lease</span>
        {breakdown?.raw.semesterCommuteHours != null && (
          <>
            <span>·</span>
            <span>{Math.round(breakdown.raw.semesterCommuteHours)}h commute/semester</span>
          </>
        )}
      </div>

      <div className="flex items-center justify-between mt-2">
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <input type="checkbox" checked={compareChecked} disabled={compareDisabled} onChange={onToggleCompare} />
          Compare
        </label>
        <button
          type="button"
          onClick={onToggleExplain}
          className="text-xs text-primary hover:underline inline-flex items-center gap-1"
        >
          Explain this ranking
          {expanded ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
        </button>
      </div>

      {expanded && breakdown && (
        <div className="mt-2 pt-2 border-t border-border space-y-1.5">
          <ExplainRow label="Cost" score={breakdown.costScore} weightPct={breakdown.weights.cost} detail={`$${breakdown.raw.trueMonthlyCost.toLocaleString()}/mo true cost`} />
          <ExplainRow
            label="Commute"
            score={breakdown.commuteScore}
            weightPct={breakdown.weights.commute}
            detail={breakdown.raw.semesterCommuteHours != null
              ? `${Math.round(breakdown.raw.semesterCommuteHours)}h/semester (${breakdown.raw.commuteDataTier})`
              : 'no schedule on file'}
          />
          <ExplainRow label="Lease risk" score={breakdown.leaseRiskScore} weightPct={breakdown.weights.leaseRisk} detail={breakdown.raw.priceFlag ? breakdown.raw.priceFlag.replace('_', ' ') : 'no price flag'} />
          <ExplainRow label="Amenity fit" score={breakdown.amenityScore} weightPct={breakdown.weights.amenityFit} detail="required amenities matched" />
        </div>
      )}
    </div>
  );
}

function ExplainRow({ label, score, weightPct, detail }: { label: string; score: number; weightPct: number; detail: string }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-20 text-muted-foreground shrink-0">{label}</span>
      <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
        <div className="h-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, score))}%` }} />
      </div>
      <span className="w-8 text-right text-foreground font-medium">{score}</span>
      <span className="w-10 text-right text-muted-foreground">×{Math.round(weightPct * 100)}%</span>
      <span className="text-muted-foreground truncate">{detail}</span>
    </div>
  );
}

function ListingCard({ listing, compareChecked, onToggleCompare, compareDisabled, saved, onToggleSaved }: {
  listing: LwListing; compareChecked: boolean; onToggleCompare: () => void; compareDisabled: boolean;
  saved: boolean; onToggleSaved: () => void;
}) {
  const amenities = listing.amenities ? listing.amenities.split(',').map((a) => a.trim()) : [];

  return (
    <div className="rounded-sm border border-border bg-card p-4 hover:border-[var(--c3-style-basic-border-accent)] transition-colors">
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="font-medium text-foreground text-sm leading-snug">{listing.title}</h3>
        <div className="flex gap-1 shrink-0 items-center">
          <SourceBadge badge={listing.displayBadge} />
          {listing.priceFlag && <PriceFlagBadge flag={listing.priceFlag} />}
          <SaveButton saved={saved} onToggle={onToggleSaved} />
        </div>
      </div>

      <p className="text-xs text-muted-foreground mb-3 flex items-center gap-1">
        <MapPin className="size-3" />
        {listing.addressDisplay}
      </p>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="rounded-xs bg-muted p-2">
          <div className="text-xs text-muted-foreground">Rent/person</div>
          <div className="font-semibold text-foreground">${listing.rentPerPersonMonthly?.toLocaleString()}/mo</div>
        </div>
        <div className="rounded-xs bg-muted p-2">
          <div className="text-xs text-muted-foreground">True Monthly Cost*</div>
          <div className="font-semibold text-foreground">
            {listing.trueMonthlyCost ? `$${listing.trueMonthlyCost.toLocaleString()}/mo` : '—'}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
        <span>{listing.bedrooms}BR / {listing.bathrooms}BA</span>
        <span>·</span>
        <span>{listing.leaseTermMonths}-mo lease</span>
        {listing.availableFrom && (
          <>
            <span>·</span>
            <span>Avail {new Date(listing.availableFrom).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span>
          </>
        )}
      </div>

      {amenities.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {amenities.slice(0, 5).map((a) => (
            <span key={a} className="inline-flex items-center rounded-xs px-1.5 py-0.5 text-xs bg-muted text-muted-foreground border border-border">
              {formatAmenity(a)}
            </span>
          ))}
          {amenities.length > 5 && (
            <span className="text-xs text-muted-foreground">+{amenities.length - 5} more</span>
          )}
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground opacity-60">
          * includes utilities estimate + amortized fees
        </p>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <input type="checkbox" checked={compareChecked} disabled={compareDisabled} onChange={onToggleCompare} />
          Compare
        </label>
      </div>
    </div>
  );
}

function SaveButton({ saved, onToggle }: { saved: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onToggle(); }}
      className={`p-1 rounded-xs transition-colors ${saved ? 'text-[var(--c3-style-basic-fg-danger)]' : 'text-muted-foreground hover:text-foreground'}`}
      title={saved ? 'Remove from saved' : 'Save this listing'}
      aria-label={saved ? 'Remove from saved' : 'Save this listing'}
      aria-pressed={saved}
    >
      <Heart className={`size-4 ${saved ? 'fill-current' : ''}`} />
    </button>
  );
}

function SourceBadge({ badge }: { badge: string }) {
  const styles: Record<string, string> = {
    SAMPLE: 'bg-muted text-muted-foreground border-border',
    LIVE: 'bg-[var(--c3-style-basic-bg-success-subtle)] text-[var(--c3-style-basic-fg-success)] border-[var(--c3-style-basic-border-success)]',
    USER: 'bg-[var(--c3-style-basic-bg-accent-subtle)] text-[var(--c3-style-basic-fg-accent)] border-[var(--c3-style-basic-border-accent)]',
  };
  return (
    <span className={`inline-flex items-center rounded-xs px-1.5 py-0.5 text-xs font-medium border ${styles[badge] ?? styles.SAMPLE}`}>
      {badge}
    </span>
  );
}

function PriceFlagBadge({ flag }: { flag: string }) {
  if (flag === 'above_market') {
    return (
      <span className="inline-flex items-center gap-1 rounded-xs px-1.5 py-0.5 text-xs font-medium bg-[var(--c3-style-basic-bg-warning-subtle)] text-[var(--c3-style-basic-fg-warning)] border border-[var(--c3-style-basic-border-warning)]">
        <TrendingUp className="size-3" />
        Above market
      </span>
    );
  }
  if (flag === 'suspiciously_low') {
    return (
      <span className="inline-flex items-center gap-1 rounded-xs px-1.5 py-0.5 text-xs font-medium bg-[var(--c3-style-basic-bg-danger-subtle)] text-[var(--c3-style-basic-fg-danger)] border border-[var(--c3-style-basic-border-danger)]">
        <AlertTriangle className="size-3" />
        Unusually low — verify before paying anything
      </span>
    );
  }
  return null;
}

function formatAmenity(a: string): string {
  const map: Record<string, string> = {
    in_unit_laundry: 'In-unit laundry',
    parking: 'Parking',
    pets_allowed: 'Pets OK',
    furnished: 'Furnished',
    air_conditioning: 'A/C',
    dishwasher: 'Dishwasher',
    gym: 'Gym',
  };
  return map[a] ?? a;
}
