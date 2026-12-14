import type { Lang, TranslationKey } from './i18n';
import type { TrendsData } from './types';

export type MarketId = 'global' | 'tr' | 'gb' | 'se' | 'de' | 'fr' | 'it' | 'es' | 'br' | 'jp' | 'ng';

export interface Market {
  id: MarketId;
  key: keyof Omit<TrendsData, 'last_updated'>;
  flag: string;
  name: TranslationKey;
  sources: string;
  /** Country lists contain only domestic artists. */
  local: boolean;
}

// Keep in sync with scripts/agents/lib/markets.mjs
export const MARKETS: Market[] = [
  { id: 'global', key: 'global_trends', flag: '🌍', name: 'market.global', sources: 'Spotify Global · Billboard Hot 100 · Apple Music', local: false },
  { id: 'tr', key: 'turkey_trends', flag: '🇹🇷', name: 'market.tr', sources: 'Spotify TR · Apple Music TR · YouTube TR', local: true },
  { id: 'gb', key: 'uk_trends', flag: '🇬🇧', name: 'market.gb', sources: 'Spotify UK · Apple Music UK', local: true },
  { id: 'se', key: 'sweden_trends', flag: '🇸🇪', name: 'market.se', sources: 'Spotify SE · Apple Music SE', local: true },
  { id: 'de', key: 'germany_trends', flag: '🇩🇪', name: 'market.de', sources: 'Spotify DE · Apple Music DE', local: true },
  { id: 'fr', key: 'france_trends', flag: '🇫🇷', name: 'market.fr', sources: 'Spotify FR · Apple Music FR', local: true },
  { id: 'it', key: 'italy_trends', flag: '🇮🇹', name: 'market.it', sources: 'Spotify IT · Apple Music IT', local: true },
  { id: 'es', key: 'spain_trends', flag: '🇪🇸', name: 'market.es', sources: 'Spotify ES · Apple Music ES', local: true },
  { id: 'br', key: 'brazil_trends', flag: '🇧🇷', name: 'market.br', sources: 'Spotify BR · Apple Music BR', local: true },
  { id: 'jp', key: 'japan_trends', flag: '🇯🇵', name: 'market.jp', sources: 'Spotify JP · Apple Music JP', local: true },
  { id: 'ng', key: 'nigeria_trends', flag: '🇳🇬', name: 'market.ng', sources: 'Spotify NG · Apple Music NG', local: true },
];

/** The tab a visitor sees first: their language's country, or Global for English. */
export const DEFAULT_MARKET: Record<Lang, MarketId> = {
  en: 'global',
  tr: 'tr',
  sv: 'se',
  de: 'de',
  fr: 'fr',
  it: 'it',
  es: 'es',
};

export const isMarketId = (v: string): v is MarketId => MARKETS.some((m) => m.id === v);
