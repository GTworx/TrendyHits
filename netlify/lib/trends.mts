import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export interface TrackRecord {
  id: string;
  track: string;
  artist: string;
  region: string;
}

// trends.json list -> region stored with likes (keep in sync with scripts/agents/lib/markets.mjs)
const REGIONS: Record<string, string> = {
  global_trends: 'GLOBAL',
  turkey_trends: 'TR',
  sweden_trends: 'SE',
  germany_trends: 'DE',
  france_trends: 'FR',
  italy_trends: 'IT',
  spain_trends: 'ES',
  uk_trends: 'GB',
  brazil_trends: 'BR',
  japan_trends: 'JP',
  nigeria_trends: 'NG',
};

let cache: { at: number; tracks: Map<string, TrackRecord> } | null = null;
const TTL_MS = 60_000;

async function loadTrends(origin: string) {
  try {
    const res = await fetch(new URL('/data/trends.json', origin));
    if (res.ok) return await res.json();
  } catch {
    /* fall back to the bundled copy */
  }
  return JSON.parse(await readFile(resolve('public/data/trends.json'), 'utf8'));
}

/** Tracks from the currently deployed trends.json, keyed by id. Title/artist always come from here, never the client. */
export async function getTracks(origin: string): Promise<Map<string, TrackRecord>> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.tracks;
  const trends = await loadTrends(origin);
  const tracks = new Map<string, TrackRecord>();
  for (const [key, region] of Object.entries(REGIONS)) {
    for (const t of trends[key] ?? []) if (!tracks.has(t.id)) tracks.set(t.id, { ...t, region });
  }
  cache = { at: Date.now(), tracks };
  return tracks;
}
