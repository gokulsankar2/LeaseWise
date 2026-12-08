import { useState, useEffect } from 'react';
import { MapPin, TrendingUp, TrendingDown, AlertTriangle, Filter, Info } from 'lucide-react';
import { c3Call } from '@/c3Action';
import type { LwListing, FetchResult } from '@/Interfaces';
import { useErrorBoundary } from '@/components/ErrorBoundary/ErrorBoundaryContext';

export function FindHousingPage() {
  const { reportError } = useErrorBoundary();
  const [listings, setListings] = useState<LwListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [maxBedrooms, setMaxBedrooms] = useState<number>(0);
  const [maxBudget, setMaxBudget] = useState<number>(0);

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
        if (!cancelled) {
          setListings(result.objs || []);
        }
      } catch (err) {
        if (!cancelled) reportError(err as Error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchListings();
    return () => { cancelled = true; };
  }, [reportError]);

  const filtered = listings.filter((l) => {
    if (maxBedrooms > 0 && (l.bedrooms ?? 0) > maxBedrooms) return false;
    if (maxBudget > 0 && (l.rentPerPersonMonthly ?? 0) > maxBudget) return false;
    return true;
  });

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-8 py-5 border-b border-border bg-card">
        <h1 className="text-2xl font-bold text-foreground">Find Housing</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Browse Ann Arbor apartments. All listings show True Monthly Cost = rent + utilities + fees.
        </p>
      </div>

      <div className="flex flex-1 min-h-0">
        {/* Filters sidebar */}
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
              <strong>{filtered.length}</strong> of{' '}
              <strong>{listings.length}</strong> listings shown
            </p>
          </div>

          <div className="mt-4 p-3 rounded-xs bg-muted">
            <p className="text-xs text-muted-foreground">
              <Info className="size-3 inline mr-1" />
              Natural-language search coming in Phase 4. For now, use the filters above.
            </p>
          </div>
        </div>

        {/* Listings */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center h-48 text-muted-foreground">
              Loading listings…
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 gap-2 text-muted-foreground">
              <MapPin className="size-8 opacity-30" />
              <p>No listings match your filters.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {filtered.map((listing) => (
                <ListingCard key={listing.id} listing={listing} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ListingCard({ listing }: { listing: LwListing }) {
  const amenities = listing.amenities ? listing.amenities.split(',').map((a) => a.trim()) : [];

  return (
    <div className="rounded-sm border border-border bg-card p-4 hover:border-[var(--c3-style-basic-border-accent)] transition-colors">
      {/* Title row */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="font-medium text-foreground text-sm leading-snug">{listing.title}</h3>
        <div className="flex gap-1 shrink-0">
          <SourceBadge badge={listing.displayBadge} />
          {listing.priceFlag && <PriceFlagBadge flag={listing.priceFlag} />}
        </div>
      </div>

      {/* Address */}
      <p className="text-xs text-muted-foreground mb-3 flex items-center gap-1">
        <MapPin className="size-3" />
        {listing.addressDisplay}
      </p>

      {/* Price grid */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="rounded-xs bg-muted p-2">
          <div className="text-xs text-muted-foreground">Rent/person</div>
          <div className="font-semibold text-foreground">
            ${listing.rentPerPersonMonthly?.toLocaleString()}/mo
          </div>
        </div>
        <div className="rounded-xs bg-muted p-2">
          <div className="text-xs text-muted-foreground">True Monthly Cost*</div>
          <div className="font-semibold text-foreground">
            {listing.trueMonthlyCost
              ? `$${listing.trueMonthlyCost.toLocaleString()}/mo`
              : '—'}
          </div>
        </div>
      </div>

      {/* Details row */}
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

      {/* Amenities */}
      {amenities.length > 0 && (
        <div className="flex flex-wrap gap-1">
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

      <p className="text-xs text-muted-foreground mt-2 opacity-60">
        * includes utilities estimate + amortized fees
      </p>
    </div>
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
        Unusually low
      </span>
    );
  }
  if (flag === 'suspiciously_low') {
    return (
      <span className="inline-flex items-center gap-1 rounded-xs px-1.5 py-0.5 text-xs font-medium bg-[var(--c3-style-basic-bg-danger-subtle)] text-[var(--c3-style-basic-fg-danger)] border border-[var(--c3-style-basic-border-danger)]">
        <TrendingDown className="size-3" />
        Unusually low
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
