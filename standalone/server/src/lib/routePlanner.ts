// Ported from pkg2d5160e6/src/{RoutePlanner,GoogleRoutesClient,GoogleRoutesConfig}.js
import { db } from '../db.js';
import { getConfigValue, setConfigValue, clearConfigValue } from '../appConfig.js';

const GOOGLE_ROUTES_KEY = 'google_routes_api_key';

export function isGoogleRoutesConfigured(): boolean {
  const key = getConfigValue(GOOGLE_ROUTES_KEY);
  return !!(key && key.length > 0);
}

export function setGoogleRoutesApiKey(key: string): boolean {
  if (!key || key.trim().length === 0) throw new Error('API key must not be empty.');
  setConfigValue(GOOGLE_ROUTES_KEY, key.trim());
  return true;
}

export function clearGoogleRoutesApiKey(): boolean {
  clearConfigValue(GOOGLE_ROUTES_KEY);
  return true;
}

export interface PlanResult {
  durationMinutes: number;
  distanceMeters: number;
  tier: 'live' | 'fallback';
  routeDescription: string;
  mode: string;
  backupDurationMinutes?: number | null;
  backupRouteDescription?: string | null;
}

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const earthRadiusM = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusM * c;
}

function parseDurationSeconds(durationStr: string | undefined): number {
  if (!durationStr) return 0;
  const match = durationStr.match(/(\d+)s/);
  return match ? parseInt(match[1], 10) : 0;
}

async function tryLiveRoute(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
  mode: string,
  distanceMeters: number
): Promise<PlanResult | null> {
  const apiKey = getConfigValue(GOOGLE_ROUTES_KEY);
  if (!apiKey) return null;
  const travelMode = mode === 'transit' ? 'TRANSIT' : 'WALK';

  const body = {
    origin: { location: { latLng: { latitude: originLat, longitude: originLng } } },
    destination: { location: { latLng: { latitude: destLat, longitude: destLng } } },
    travelMode,
    computeAlternativeRoutes: true,
    languageCode: 'en-US',
    units: 'IMPERIAL',
  };

  const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.description',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Google Routes HTTP ${response.status}: ${await response.text()}`);
  }
  const parsed = (await response.json()) as { routes?: { duration: string; distanceMeters?: number; description?: string }[] };
  if (!parsed.routes || parsed.routes.length === 0) return null;

  const primary = parsed.routes[0];
  const primaryMinutes = parseDurationSeconds(primary.duration) / 60;
  // Google's computeRoutes returns a single traffic-aware point estimate, not a
  // percentile distribution. Pad by 15% to approximate p85.
  const p85Minutes = primaryMinutes * 1.15;

  const result: PlanResult = {
    durationMinutes: p85Minutes,
    distanceMeters: primary.distanceMeters || distanceMeters,
    tier: 'live',
    routeDescription: primary.description || (mode === 'transit' ? 'Transit route' : 'Walking route'),
    mode,
  };

  if (parsed.routes.length > 1) {
    const backup = parsed.routes[1];
    result.backupDurationMinutes = (parseDurationSeconds(backup.duration) / 60) * 1.15;
    result.backupRouteDescription = backup.description || 'Alternate route';
  }

  return result;
}

function tryZoneFallback(zoneId: string, destCampus: string, mode: string, distanceMeters: number): PlanResult | null {
  const row = db
    .prepare('SELECT * FROM zone_travel_fallback WHERE zone_id = ? AND to_campus = ? LIMIT 1')
    .get(zoneId, destCampus) as
    | { straight_line_m: number | null; walk_min_est: number | null; bus_door_door_min_p85_est: number | null }
    | undefined;
  if (!row) return null;
  const minutes = mode === 'transit' && row.bus_door_door_min_p85_est != null ? row.bus_door_door_min_p85_est : row.walk_min_est;
  if (minutes == null) return null;
  return {
    durationMinutes: minutes,
    distanceMeters: row.straight_line_m || distanceMeters,
    tier: 'fallback',
    routeDescription: mode === 'transit' ? 'Magic Bus / TheRide (scheduled estimate)' : 'Walking (estimated)',
    mode,
  };
}

function straightLineEstimate(distanceMeters: number, mode: string): PlanResult {
  const walkSpeedMps = 1.3;
  const detourFactor = 1.3;
  const walkMinutes = (distanceMeters * detourFactor) / walkSpeedMps / 60;
  const minutes = mode === 'transit' ? Math.max(walkMinutes * 0.6, 10) : walkMinutes;
  return {
    durationMinutes: minutes,
    distanceMeters,
    tier: 'fallback',
    routeDescription: mode === 'transit' ? 'Estimated transit (no zone data)' : 'Estimated walk (straight-line)',
    mode,
  };
}

export async function plan(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
  mode: string,
  zoneId?: string | null,
  destCampus?: string | null
): Promise<PlanResult> {
  const distanceMeters = haversineMeters(originLat, originLng, destLat, destLng);

  if (isGoogleRoutesConfigured()) {
    try {
      const liveResult = await tryLiveRoute(originLat, originLng, destLat, destLng, mode, distanceMeters);
      if (liveResult) return liveResult;
    } catch (e) {
      console.warn(`Google Routes call failed, falling back to zone/estimate tier: ${(e as Error).message}`);
    }
  }

  if (zoneId && destCampus) {
    const fallbackResult = tryZoneFallback(zoneId, destCampus, mode, distanceMeters);
    if (fallbackResult) return fallbackResult;
  }

  return straightLineEstimate(distanceMeters, mode);
}
