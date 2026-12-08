// Ported from pkg2d5160e6/src/{CensusGeocoderClient,NominatimClient,GeocodingService}.js
import { db } from '../db.js';
import { haversineMeters } from './routePlanner.js';

export interface GeocodeResult {
  lat?: number;
  lng?: number;
  source: string;
  matched: boolean;
  matchedAddress?: string;
}

export async function geocodeAddress(address: string): Promise<GeocodeResult> {
  try {
    const url = `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=${encodeURIComponent(address)}&benchmark=Public_AR_Current&format=json`;
    const resp = await fetch(url);
    if (resp.ok) {
      const json = (await resp.json()) as { result?: { addressMatches?: { coordinates: { x: number; y: number }; matchedAddress: string }[] } };
      const matches = json.result?.addressMatches;
      if (matches && matches.length > 0) {
        const m = matches[0];
        return { lat: m.coordinates.y, lng: m.coordinates.x, source: 'census', matched: true, matchedAddress: m.matchedAddress };
      }
    }
  } catch (e) {
    console.warn(`Census geocoder failed for "${address}": ${(e as Error).message}`);
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1`;
    const resp = await fetch(url, { headers: { 'User-Agent': 'LeaseWise/1.0 (standalone build)' } });
    if (resp.ok) {
      const json = (await resp.json()) as { lat: string; lon: string; display_name: string }[];
      if (json && json.length > 0) {
        const n = json[0];
        return { lat: parseFloat(n.lat), lng: parseFloat(n.lon), source: 'nominatim', matched: true, matchedAddress: n.display_name };
      }
    }
  } catch (e) {
    console.warn(`Nominatim geocoder failed for "${address}": ${(e as Error).message}`);
  }

  return { matched: false, source: 'none' };
}

export interface BackfillResult {
  totalBuildings: number;
  geocodedCount: number;
  flaggedCount: number;
  unmatchedCount: number;
  flaggedBuildingsJson: string;
}

export async function backfillBuildings(): Promise<BackfillResult> {
  const buildings = db
    .prepare('SELECT id, building_code, building_name, address, lat, lng FROM lw_campus_building LIMIT 50')
    .all() as { id: string; building_code: string; building_name: string; address: string | null; lat: number | null; lng: number | null }[];

  let geocodedCount = 0;
  let flaggedCount = 0;
  let unmatchedCount = 0;
  const flagged: Record<string, unknown>[] = [];

  for (const b of buildings) {
    const result = await geocodeAddress(b.address || '');
    if (!result.matched || result.lat == null || result.lng == null) {
      unmatchedCount++;
      continue;
    }
    geocodedCount++;
    const deltaM = b.lat != null && b.lng != null ? haversineMeters(b.lat, b.lng, result.lat, result.lng) : 0;
    const pendingReview = deltaM > 150;
    if (pendingReview) {
      flaggedCount++;
      flagged.push({ buildingCode: b.building_code, deltaMeters: Math.round(deltaM), oldLat: b.lat, oldLng: b.lng, newLat: result.lat, newLng: result.lng });
    }

    // Never overwrite lat/lng silently: record the delta and quality flag only.
    db.prepare('UPDATE lw_campus_building SET coord_quality = ?, coord_delta_meters = ?, pending_review = ? WHERE id = ?').run(
      'geocoded',
      deltaM,
      pendingReview ? 1 : 0,
      b.id
    );
  }

  return {
    totalBuildings: buildings.length,
    geocodedCount,
    flaggedCount,
    unmatchedCount,
    flaggedBuildingsJson: JSON.stringify(flagged),
  };
}
