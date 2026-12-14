export interface Track {
  id: string;
  rank: number;
  artist: string;
  track: string;
  note_tr: string;
  note_en: string;
  /** Notes in the other dashboard languages; older data may not have them (falls back to note_en). */
  note_sv?: string;
  note_de?: string;
  note_fr?: string;
  note_it?: string;
  note_es?: string;
  source: string;
  /** Media Enricher (iTunes Search API); null when no match was found */
  artwork_url?: string | null;
  preview_url?: string | null;
  apple_music_url?: string | null;
}

export interface TrendsData {
  last_updated: string;
  global_trends: Track[];
  turkey_trends: Track[];
  sweden_trends?: Track[];
  germany_trends?: Track[];
  france_trends?: Track[];
  italy_trends?: Track[];
  spain_trends?: Track[];
  uk_trends?: Track[];
  brazil_trends?: Track[];
  japan_trends?: Track[];
  nigeria_trends?: Track[];
}

export type LikesMap = Record<string, number>;
