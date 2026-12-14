// Deterministic validation layer that runs after the LLM Formatter/Validator agent.
import { MARKETS, NOTE_LANGS } from './markets.mjs';

const TR_MAP = { ç: 'c', Ç: 'c', ğ: 'g', Ğ: 'g', ı: 'i', İ: 'i', ö: 'o', Ö: 'o', ş: 's', Ş: 's', ü: 'u', Ü: 'u' };

// Latin text slugs to a-z0-9 as before (so existing ids don't change); letters from other scripts
// (Japanese, Cyrillic, …) are kept instead of being dropped, so non-Latin titles stay distinct.
export function slugify(s) {
  return String(s)
    .replace(/[çÇğĞıİöÖşŞüÜ]/g, (c) => TR_MAP[c])
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

export function trackId(region, artist, track) {
  return `${region}-${slugify(artist)}-${slugify(track)}`.slice(0, 128).replace(/-+$/, '');
}

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const limitWords = (s, n = 8) => clean(s).split(' ').slice(0, n).join(' ');

/**
 * Builds a schema-valid list: trims fields, assigns stable ids (reusing previous ids for the same song),
 * drops duplicates/invalid rows and renumbers ranks.
 */
export function normalizeList(items, region, previous = []) {
  const prevByTrack = new Map(previous.map((p) => [`${slugify(p.track)}|${slugify(p.artist).split('-')[0]}`, p.id]));
  const seen = new Set();
  const out = [];

  for (const it of items ?? []) {
    const artist = clean(it.artist);
    const track = clean(it.track);
    if (!artist || !track) continue;

    const key = `${slugify(track)}|${slugify(artist).split('-')[0]}`;
    const id = prevByTrack.get(key) ?? trackId(region, artist, track);
    if (seen.has(id) || seen.has(key)) continue;
    seen.add(id).add(key);

    out.push({
      id,
      rank: out.length + 1,
      artist,
      track,
      ...Object.fromEntries(NOTE_LANGS.map((l) => [`note_${l}`, limitWords(it[`note_${l}`])])),
      source: clean(it.source) || `Spotify ${region === 'global' ? 'Global' : region.toUpperCase()}`,
    });
  }
  return out;
}

// note_tr / note_en are required; the other note languages fall back to note_en in the dashboard.
const NOTE_FIELDS = ['note_tr', 'note_en'];

/** Global and Turkey are required; the other markets are optional but must be valid when present. */
export function validateTrends(data) {
  const errors = [];
  if (Number.isNaN(Date.parse(data.last_updated))) errors.push('last_updated is not ISO 8601');
  for (const { key: listName, min } of MARKETS) {
    const list = data[listName];
    if (list === undefined && !['global_trends', 'turkey_trends'].includes(listName)) continue;
    if (!Array.isArray(list) || list.length < min) {
      errors.push(`${listName} has ${list?.length ?? 0} tracks (min ${min})`);
      continue;
    }
    list.forEach((t, i) => {
      for (const f of ['id', 'artist', 'track', 'source', ...NOTE_FIELDS]) {
        if (typeof t[f] !== 'string' || !t[f]) errors.push(`${listName}[${i}].${f} missing`);
      }
      if (t.rank !== i + 1) errors.push(`${listName}[${i}].rank should be ${i + 1}`);
      for (const f of ['artwork_url', 'preview_url', 'apple_music_url']) {
        if (t[f] != null && !/^https:\/\//.test(t[f])) errors.push(`${listName}[${i}].${f} must be an https URL or null`);
      }
    });
  }
  return errors;
}
