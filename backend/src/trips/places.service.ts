import { Injectable } from '@nestjs/common';
import { AppLogger } from '../common/logger/app-logger.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ETHIOPIA_POPULAR_PLACES,
  normalizeQueryText,
  PlaceCandidate,
  PlaceSuggestion,
  rankAndDedupePlaces,
} from './places.util';

interface FrequentTripPlaceRow {
  label: string;
  lat: number;
  lng: number;
  usage_count: number;
}

interface PhotonResponse {
  features?: Array<{
    geometry?: { coordinates?: [number, number] };
    properties?: {
      osm_id?: number;
      name?: string;
      street?: string;
      district?: string;
      suburb?: string;
      city?: string;
      town?: string;
      state?: string;
      country?: string;
      countrycode?: string;
    };
  }>;
}

interface NominatimItem {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    road?: string;
    neighbourhood?: string;
    suburb?: string;
    city_district?: string;
    city?: string;
    town?: string;
    state?: string;
    country?: string;
  };
}

interface CachedEntry<T> {
  expiresAt: number;
  data: T;
}

@Injectable()
export class PlacesService {
  private readonly osmCache = new Map<string, CachedEntry<PlaceCandidate[]>>();
  private frequentPlacesCache: CachedEntry<PlaceCandidate[]> | null = null;
  private readonly cacheTtlMs = 5 * 60 * 1000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
  ) {}

  async suggestPlaces(
    rawQuery: string,
    userLat?: number,
    userLng?: number,
    limit = 8,
  ): Promise<PlaceSuggestion[]> {
    const trimmed = rawQuery.trim();
    const frequentPlaces = await this.getFrequentTripPlaces();

    // When query is empty or 1 char, still return top matching hubs + frequent trip places immediately
    if (trimmed.length < 2) {
      return rankAndDedupePlaces(trimmed, [...frequentPlaces, ...ETHIOPIA_POPULAR_PLACES], {
        userLat,
        userLng,
        limit,
      });
    }

    const osmResults = await this.fetchOsmAutocomplete(trimmed, userLat, userLng);
    const allCandidates: PlaceCandidate[] = [
      ...frequentPlaces,
      ...ETHIOPIA_POPULAR_PLACES,
      ...osmResults,
    ];

    return rankAndDedupePlaces(trimmed, allCandidates, {
      userLat,
      userLng,
      limit,
    });
  }

  private async getFrequentTripPlaces(): Promise<PlaceCandidate[]> {
    if (this.frequentPlacesCache && this.frequentPlacesCache.expiresAt > Date.now()) {
      return this.frequentPlacesCache.data;
    }

    try {
      const rows = await this.prisma.$queryRaw<FrequentTripPlaceRow[]>`
        SELECT
          label,
          AVG(lat)::double precision AS lat,
          AVG(lng)::double precision AS lng,
          COUNT(*)::int AS usage_count
        FROM (
          SELECT pickup_label AS label, pickup_lat AS lat, pickup_lng AS lng FROM "trips"
          WHERE status <> 'cancelled'::"TripStatus"
          UNION ALL
          SELECT dest_label AS label, dest_lat AS lat, dest_lng AS lng FROM "trips"
          WHERE status <> 'cancelled'::"TripStatus"
        ) combined
        WHERE LENGTH(TRIM(label)) >= 2
        GROUP BY label
        ORDER BY usage_count DESC
        LIMIT 80
      `;

      const mapped: PlaceCandidate[] = rows.map((row, idx) => ({
        id: `freq-${idx}-${normalizeQueryText(row.label)}`,
        name: row.label,
        subtitle: `Popular on RideMate (${row.usage_count} ${row.usage_count === 1 ? 'trip' : 'trips'})`,
        label: row.label,
        lat: Number(row.lat),
        lng: Number(row.lng),
        source: 'frequent',
        usageCount: Number(row.usage_count),
      }));

      this.frequentPlacesCache = {
        data: mapped,
        expiresAt: Date.now() + 60 * 1000,
      };
      return mapped;
    } catch {
      return [];
    }
  }

  private async fetchOsmAutocomplete(
    query: string,
    userLat?: number,
    userLng?: number,
  ): Promise<PlaceCandidate[]> {
    const cacheKey = `${normalizeQueryText(query)}:${userLat?.toFixed(2) ?? ''}:${userLng?.toFixed(2) ?? ''}`;
    const cached = this.osmCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const results = await this.queryPhoton(query, userLat, userLng);
    const finalResults = results.length > 0 ? results : await this.queryNominatim(query);

    if (this.osmCache.size > 250) {
      const firstKey = this.osmCache.keys().next().value;
      if (firstKey) {
        this.osmCache.delete(firstKey);
      }
    }

    this.osmCache.set(cacheKey, {
      data: finalResults,
      expiresAt: Date.now() + this.cacheTtlMs,
    });

    return finalResults;
  }

  private async queryPhoton(
    query: string,
    userLat?: number,
    userLng?: number,
  ): Promise<PlaceCandidate[]> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);

    try {
      const biasLat = userLat ?? 9.0108;
      const biasLng = userLng ?? 38.7613;
      // Bias towards Ethiopia (bbox roughly 32.9..48.0 lon, 3.4..14.9 lat)
      const url =
        `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}` +
        `&lat=${biasLat}&lon=${biasLng}&limit=8&bbox=32.9,3.4,48.0,14.9`;

      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'RideMateMVP/0.1' },
      });
      if (!res.ok) {
        return [];
      }

      const json = (await res.json()) as PhotonResponse;
      const mapped: PlaceCandidate[] = [];

      for (const feat of json.features ?? []) {
        const coords = feat.geometry?.coordinates;
        const props = feat.properties;
        if (!coords || coords.length < 2 || !props) {
          continue;
        }
        if (props.countrycode && props.countrycode.toUpperCase() !== 'ET') {
          continue;
        }

        const primaryName = props.name || props.street || props.district || props.city;
        if (!primaryName) {
          continue;
        }

        const areaParts = Array.from(
          new Set(
            [
              props.district ?? props.suburb,
              props.city ?? props.town,
              props.state,
              props.country,
            ].filter((p): p is string => Boolean(p) && p !== primaryName),
          ),
        );

        const subtitle = areaParts.slice(0, 3).join(', ') || 'Ethiopia';
        const shortContext = areaParts[0];
        const label = shortContext ? `${primaryName}, ${shortContext}` : primaryName;

        mapped.push({
          id: `photon-${props.osm_id ?? `${coords[1]}-${coords[0]}`}`,
          name: primaryName,
          subtitle,
          label,
          lat: coords[1],
          lng: coords[0],
          source: 'osm',
        });
      }

      return mapped;
    } catch (error) {
      this.logger.debug(
        `Photon lookup skipped: ${error instanceof Error ? error.message : String(error)}`,
        'PlacesService',
      );
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  private async queryNominatim(query: string): Promise<PlaceCandidate[]> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=et&limit=6&q=${encodeURIComponent(
        query,
      )}`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'RideMateMVP/0.1' },
      });
      if (!res.ok) {
        return [];
      }

      const json = (await res.json()) as NominatimItem[];
      return json.map((item) => {
        const parts = item.display_name
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const name = parts[0] ?? query;
        const areaParts = Array.from(
          new Set(
            [
              item.address?.suburb ?? item.address?.neighbourhood ?? item.address?.city_district,
              item.address?.city ?? item.address?.town,
              item.address?.state,
              item.address?.country,
            ].filter((p): p is string => Boolean(p) && p !== name),
          ),
        );
        const subtitle = areaParts.join(', ') || parts.slice(1, 4).join(', ') || 'Ethiopia';
        const shortContext = areaParts[0] ?? parts[1];

        return {
          id: `nom-${item.place_id}`,
          name,
          subtitle,
          label: shortContext ? `${name}, ${shortContext}` : name,
          lat: Number(item.lat),
          lng: Number(item.lon),
          source: 'osm',
        };
      });
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }
}
