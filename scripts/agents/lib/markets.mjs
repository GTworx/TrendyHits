// The chart markets the pipeline researches. `key` is the list name in trends.json, `id` prefixes track ids,
// `region` is stored with likes, `itunes` is the store country the Media Enricher searches first.
export const MARKETS = [
  { id: 'global', key: 'global_trends', region: 'GLOBAL', itunes: 'us', name: 'Global', min: 20 },
  { id: 'tr', key: 'turkey_trends', region: 'TR', itunes: 'tr', name: 'Türkiye', local: 'Türk', min: 20 },
  { id: 'se', key: 'sweden_trends', region: 'SE', itunes: 'se', name: 'İsveç', local: 'İsveçli', min: 10 },
  { id: 'de', key: 'germany_trends', region: 'DE', itunes: 'de', name: 'Almanya', local: 'Alman', min: 10 },
  { id: 'fr', key: 'france_trends', region: 'FR', itunes: 'fr', name: 'Fransa', local: 'Fransız', min: 10 },
  { id: 'it', key: 'italy_trends', region: 'IT', itunes: 'it', name: 'İtalya', local: 'İtalyan', min: 10 },
  { id: 'es', key: 'spain_trends', region: 'ES', itunes: 'es', name: 'İspanya', local: 'İspanyol', min: 10 },
];

/** Languages every track note is written in (note_tr, note_en, …). Matches the dashboard languages. */
export const NOTE_LANGS = ['tr', 'en', 'sv', 'de', 'fr', 'it', 'es'];
