export type PlaceSource = 'popular' | 'frequent' | 'osm' | 'recent';

export interface PlaceSuggestion {
  id: string;
  name: string;
  subtitle: string;
  label: string;
  lat: number;
  lng: number;
  source: PlaceSource;
  usageCount?: number;
}

export interface PlaceCandidate extends PlaceSuggestion {
  aliases?: string[];
  popularityWeight?: number;
}

/**
 * Curated Ethiopian cities & high-demand Addis Ababa ride-hailing hubs.
 * Enables instant prefix/typo matching even for short queries like "Add", "Bole", "Mek".
 */
export const ETHIOPIA_POPULAR_PLACES: PlaceCandidate[] = [
  {
    id: 'hub-addis-ababa',
    name: 'Addis Ababa',
    subtitle: 'Capital City, Ethiopia',
    label: 'Addis Ababa',
    lat: 9.0108,
    lng: 38.7613,
    source: 'popular',
    popularityWeight: 100,
    aliases: ['addis', 'finfinne', 'sheger'],
  },
  {
    id: 'hub-bole-medhanialem',
    name: 'Bole Medhanialem',
    subtitle: 'Bole, Addis Ababa',
    label: 'Bole Medhanialem, Bole',
    lat: 8.9974,
    lng: 38.7868,
    source: 'popular',
    popularityWeight: 95,
    aliases: ['bole', 'medhanialem', 'edna mall'],
  },
  {
    id: 'hub-bole-airport',
    name: 'Bole International Airport',
    subtitle: 'Bole, Addis Ababa',
    label: 'Bole International Airport',
    lat: 8.9779,
    lng: 38.7993,
    source: 'popular',
    popularityWeight: 92,
    aliases: ['airport', 'bole', 'add'],
  },
  {
    id: 'hub-bole-atlas',
    name: 'Atlas / Bole Road',
    subtitle: 'Bole, Addis Ababa',
    label: 'Atlas, Bole Road',
    lat: 9.0029,
    lng: 38.7805,
    source: 'popular',
    popularityWeight: 82,
    aliases: ['bole', 'atlas', 'cape verde'],
  },
  {
    id: 'hub-bole-michael',
    name: 'Bole Michael',
    subtitle: 'Bole, Addis Ababa',
    label: 'Bole Michael',
    lat: 8.9794,
    lng: 38.7746,
    source: 'popular',
    popularityWeight: 78,
    aliases: ['bole', 'michael'],
  },
  {
    id: 'hub-bole-bulbula',
    name: 'Bole Bulbula',
    subtitle: 'Bole, Addis Ababa',
    label: 'Bole Bulbula',
    lat: 8.9482,
    lng: 38.7798,
    source: 'popular',
    popularityWeight: 76,
    aliases: ['bole', 'bulbula'],
  },
  {
    id: 'hub-meskel-square',
    name: 'Meskel Square',
    subtitle: 'Kirkos, Addis Ababa',
    label: 'Meskel Square',
    lat: 9.0108,
    lng: 38.7613,
    source: 'popular',
    popularityWeight: 94,
    aliases: ['meskel', 'stadion', 'stadium'],
  },
  {
    id: 'hub-megenagna',
    name: 'Megenagna',
    subtitle: 'Yeka / Bole, Addis Ababa',
    label: 'Megenagna Square',
    lat: 9.0205,
    lng: 38.8017,
    source: 'popular',
    popularityWeight: 90,
    aliases: ['megenagna', 'zeg', 'lem hotel'],
  },
  {
    id: 'hub-piassa',
    name: 'Piassa',
    subtitle: 'Arada, Addis Ababa',
    label: 'Piassa, Arada',
    lat: 9.0331,
    lng: 38.7501,
    source: 'popular',
    popularityWeight: 88,
    aliases: ['piazza', 'arada', 'churchill'],
  },
  {
    id: 'hub-mexico',
    name: 'Mexico Square',
    subtitle: 'Lideta / Kirkos, Addis Ababa',
    label: 'Mexico Square',
    lat: 9.0103,
    lng: 38.7444,
    source: 'popular',
    popularityWeight: 86,
    aliases: ['mexico', 'shebelle'],
  },
  {
    id: 'hub-kazanchis',
    name: 'Kazanchis',
    subtitle: 'Kirkos, Addis Ababa',
    label: 'Kazanchis',
    lat: 9.0167,
    lng: 38.7697,
    source: 'popular',
    popularityWeight: 84,
    aliases: ['casanchis', 'uneca'],
  },
  {
    id: 'hub-4-kilo',
    name: '4 Kilo (Arat Kilo)',
    subtitle: 'Arada, Addis Ababa',
    label: '4 Kilo, Arat Kilo',
    lat: 9.0339,
    lng: 38.7634,
    source: 'popular',
    popularityWeight: 83,
    aliases: ['arat kilo', '4 kilo'],
  },
  {
    id: 'hub-6-kilo',
    name: '6 Kilo (Sidist Kilo)',
    subtitle: 'Gullele / Arada, Addis Ababa',
    label: '6 Kilo, Addis Ababa University',
    lat: 9.0468,
    lng: 38.7615,
    source: 'popular',
    popularityWeight: 81,
    aliases: ['sidist kilo', '6 kilo', 'aau'],
  },
  {
    id: 'hub-cmc',
    name: 'CMC Michael',
    subtitle: 'Yeka / Lemi Kura, Addis Ababa',
    label: 'CMC, Addis Ababa',
    lat: 9.0209,
    lng: 38.8421,
    source: 'popular',
    popularityWeight: 80,
    aliases: ['cmc', 'safari', 'gurd shola'],
  },
  {
    id: 'hub-ayat',
    name: 'Ayat Condominium',
    subtitle: 'Lemi Kura, Addis Ababa',
    label: 'Ayat, Addis Ababa',
    lat: 9.0218,
    lng: 38.8768,
    source: 'popular',
    popularityWeight: 79,
    aliases: ['ayat', 'tafo'],
  },
  {
    id: 'hub-sarbet',
    name: 'Sarbet',
    subtitle: 'Nifas Silk-Lafto, Addis Ababa',
    label: 'Sarbet, Addis Ababa',
    lat: 9.0005,
    lng: 38.7429,
    source: 'popular',
    popularityWeight: 77,
    aliases: ['sarbet', 'au', 'african union'],
  },
  {
    id: 'hub-gerji',
    name: 'Gerji Mebrat Hail',
    subtitle: 'Bole, Addis Ababa',
    label: 'Gerji, Bole',
    lat: 8.9993,
    lng: 38.8075,
    source: 'popular',
    popularityWeight: 76,
    aliases: ['gerji', 'imperial', 'bole'],
  },
  {
    id: 'hub-saris',
    name: 'Saris Adey Abeba',
    subtitle: 'Akaki Kality, Addis Ababa',
    label: 'Saris, Addis Ababa',
    lat: 8.9531,
    lng: 38.7628,
    source: 'popular',
    popularityWeight: 75,
    aliases: ['saris', 'kality'],
  },
  {
    id: 'hub-jemo',
    name: 'Jemo Michael',
    subtitle: 'Nifas Silk-Lafto, Addis Ababa',
    label: 'Jemo, Addis Ababa',
    lat: 8.9587,
    lng: 38.7145,
    source: 'popular',
    popularityWeight: 74,
    aliases: ['jemo', 'lebu'],
  },
  {
    id: 'hub-tor-hailoch',
    name: 'Tor Hailoch',
    subtitle: 'Lideta / Kolfe Keranio, Addis Ababa',
    label: 'Tor Hailoch',
    lat: 9.0082,
    lng: 38.7248,
    source: 'popular',
    popularityWeight: 74,
    aliases: ['tor hailoch', 'bethel'],
  },
  {
    id: 'hub-mekelle',
    name: 'Mekelle',
    subtitle: 'Tigray Region, Ethiopia',
    label: 'Mekelle, Tigray',
    lat: 13.4967,
    lng: 39.4753,
    source: 'popular',
    popularityWeight: 89,
    aliases: ['mekele', 'mekelle', 'tigray'],
  },
  {
    id: 'hub-bahir-dar',
    name: 'Bahir Dar',
    subtitle: 'Amhara Region, Ethiopia',
    label: 'Bahir Dar, Amhara',
    lat: 11.5742,
    lng: 37.3614,
    source: 'popular',
    popularityWeight: 87,
    aliases: ['bahirdar', 'bahir dar', 'tana'],
  },
  {
    id: 'hub-hawassa',
    name: 'Hawassa',
    subtitle: 'Sidama Region, Ethiopia',
    label: 'Hawassa, Sidama',
    lat: 7.0504,
    lng: 38.4955,
    source: 'popular',
    popularityWeight: 87,
    aliases: ['awassa', 'hawassa'],
  },
  {
    id: 'hub-adama',
    name: 'Adama (Nazret)',
    subtitle: 'Oromia Region, Ethiopia',
    label: 'Adama, Oromia',
    lat: 8.54,
    lng: 39.27,
    source: 'popular',
    popularityWeight: 86,
    aliases: ['adama', 'nazret', 'nazareth'],
  },
  {
    id: 'hub-dire-dawa',
    name: 'Dire Dawa',
    subtitle: 'Dire Dawa City, Ethiopia',
    label: 'Dire Dawa',
    lat: 9.6009,
    lng: 41.8501,
    source: 'popular',
    popularityWeight: 84,
    aliases: ['dire dawa', 'diredawa'],
  },
  {
    id: 'hub-gondar',
    name: 'Gondar',
    subtitle: 'Amhara Region, Ethiopia',
    label: 'Gondar, Amhara',
    lat: 12.603,
    lng: 37.4521,
    source: 'popular',
    popularityWeight: 83,
    aliases: ['gonder', 'gondar'],
  },
  {
    id: 'hub-jimma',
    name: 'Jimma',
    subtitle: 'Oromia Region, Ethiopia',
    label: 'Jimma, Oromia',
    lat: 7.6734,
    lng: 36.8344,
    source: 'popular',
    popularityWeight: 80,
    aliases: ['jima', 'jimma'],
  },
];

export function normalizeQueryText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) {
      prev[j] = curr[j];
    }
  }

  return prev[b.length];
}

function haversineDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Scores how well a candidate matches a query. Higher is better; 0 means no meaningful match.
 * Supports exact matches, prefix matches ("Add" -> "Addis Ababa"), multi-word token prefixes,
 * substring matches, and minor spelling typos ("Adis" -> "Addis Ababa", "Mekele" -> "Mekelle").
 */
export function scorePlaceMatch(rawQuery: string, candidate: PlaceCandidate): number {
  const q = normalizeQueryText(rawQuery);
  if (!q) {
    return 1 + (candidate.popularityWeight ?? 0) * 0.5 + (candidate.usageCount ?? 0) * 5;
  }

  const name = normalizeQueryText(candidate.name);
  const subtitle = normalizeQueryText(candidate.subtitle);
  const aliases = (candidate.aliases ?? []).map(normalizeQueryText);
  const searchableTexts = [name, ...aliases, subtitle];
  const qTokens = q.split(' ');

  let textScore = 0;

  if (name === q) {
    textScore = 1000;
  } else if (name.startsWith(q)) {
    textScore = 850 - Math.min(80, name.length - q.length);
  } else if (aliases.some((a) => a === q)) {
    textScore = 800;
  } else if (aliases.some((a) => a.startsWith(q))) {
    textScore = 720;
  } else {
    const nameWords = name.split(' ');
    if (nameWords.some((w) => w.startsWith(q))) {
      textScore = 660;
    } else if (
      qTokens.length > 1 &&
      qTokens.every((qt) =>
        searchableTexts.some((txt) => txt.split(' ').some((w) => w.startsWith(qt))),
      )
    ) {
      textScore = 620;
    } else if (name.includes(q)) {
      textScore = 540;
    } else if (subtitle.startsWith(q) || subtitle.split(' ').some((w) => w.startsWith(q))) {
      textScore = 480;
    } else if (subtitle.includes(q) || aliases.some((a) => a.includes(q))) {
      textScore = 400;
    } else if (q.length >= 3) {
      // Typo tolerance against words in name and aliases
      const maxEdits = q.length >= 6 ? 2 : 1;
      const allWords = [...nameWords, ...aliases.flatMap((a) => a.split(' '))].filter(
        (w) => w.length >= 3,
      );

      let bestDist = Infinity;
      for (const word of allWords) {
        const prefixSlice = word.slice(0, Math.min(word.length, q.length + 1));
        const dPrefix = levenshteinDistance(q, prefixSlice);
        const dFull = levenshteinDistance(q, word);
        bestDist = Math.min(bestDist, dPrefix, dFull);
      }

      if (bestDist <= maxEdits) {
        textScore = 380 - bestDist * 70;
      }
    }
  }

  // OSM results already passed remote query matching; give a small floor if query matched remotely
  if (textScore === 0 && candidate.source === 'osm') {
    textScore = 220;
  }

  if (textScore === 0) {
    return 0;
  }

  const popularityBoost = (candidate.popularityWeight ?? 0) * 3.5;
  const frequencyBoost = Math.min(260, (candidate.usageCount ?? 0) * 25);

  return textScore + popularityBoost + frequencyBoost;
}

/**
 * Deduplicates nearby/same-named suggestions and returns the top ranked matches.
 */
export function rankAndDedupePlaces(
  query: string,
  candidates: PlaceCandidate[],
  options?: { userLat?: number; userLng?: number; limit?: number },
): PlaceSuggestion[] {
  const limit = options?.limit ?? 8;
  const scored: Array<{ item: PlaceCandidate; score: number }> = [];

  for (const item of candidates) {
    let score = scorePlaceMatch(query, item);
    if (score <= 0) {
      continue;
    }

    if (options?.userLat !== undefined && options?.userLng !== undefined) {
      const distKm =
        haversineDistanceMeters(options.userLat, options.userLng, item.lat, item.lng) / 1000;
      // Gentle proximity bonus (up to +40 for very nearby places)
      score += Math.max(0, 40 - distKm * 1.5);
    }

    scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score);

  const deduped: PlaceSuggestion[] = [];
  for (const entry of scored) {
    const normName = normalizeQueryText(entry.item.name);
    const duplicateIdx = deduped.findIndex((existing) => {
      const existingNorm = normalizeQueryText(existing.name);
      const distM = haversineDistanceMeters(
        existing.lat,
        existing.lng,
        entry.item.lat,
        entry.item.lng,
      );
      return (
        existingNorm === normName ||
        ((existingNorm.includes(normName) || normName.includes(existingNorm)) && distM < 400) ||
        distM < 120
      );
    });

    if (duplicateIdx >= 0) {
      // Preserve highest usageCount if a frequent DB entry merged with a hub
      const existing = deduped[duplicateIdx];
      if ((entry.item.usageCount ?? 0) > (existing.usageCount ?? 0)) {
        existing.usageCount = entry.item.usageCount;
        if (existing.source === 'osm') {
          existing.source = 'frequent';
        }
      }
      continue;
    }

    deduped.push({
      id: entry.item.id,
      name: entry.item.name,
      subtitle: entry.item.subtitle,
      label: entry.item.label,
      lat: entry.item.lat,
      lng: entry.item.lng,
      source: entry.item.source,
      ...(entry.item.usageCount ? { usageCount: entry.item.usageCount } : {}),
    });

    if (deduped.length >= limit) {
      break;
    }
  }

  return deduped;
}
