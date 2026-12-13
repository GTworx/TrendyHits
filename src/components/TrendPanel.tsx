import { useI18n } from '../i18n';
import type { Market } from '../markets';
import type { LikesMap, Track } from '../types';
import { TrackRow } from './TrackRow';
import { panelId, tabId } from './MarketTabs';

interface Props {
  market: Market;
  tracks: Track[];
  likes: LikesMap;
  likedIds: Set<string>;
  onLike: (track: Track) => void;
  currentId: string | null;
  isPlaying: boolean;
  progress: number;
  onTogglePlay: (track: Track) => void;
}

export function TrendPanel({ market, tracks, likes, likedIds, onLike, currentId, isPlaying, progress, onTogglePlay }: Props) {
  const { t } = useI18n();

  return (
    <section
      id={panelId(market.id)}
      role="tabpanel"
      aria-labelledby={tabId(market.id)}
      className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <header className="flex items-end justify-between gap-3 border-b border-zinc-200 px-4 py-4 dark:border-zinc-800">
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold tracking-tight">
            <span aria-hidden="true">{market.flag} </span>
            {t(market.name)}
          </h2>
          <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
            {market.local && <>{t('lists.localArtists')} · </>}
            {market.sources}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          {tracks.length} {t('lists.tracks')}
        </span>
      </header>
      <ol className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {tracks.map((track) => {
          const active = currentId === track.id;
          return (
            <TrackRow
              key={track.id}
              track={track}
              likes={likes[track.id] ?? 0}
              liked={likedIds.has(track.id)}
              onLike={onLike}
              active={active}
              playing={active && isPlaying}
              progress={active ? progress : 0}
              onTogglePlay={onTogglePlay}
            />
          );
        })}
      </ol>
    </section>
  );
}
