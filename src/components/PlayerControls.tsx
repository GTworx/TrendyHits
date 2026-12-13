import { useI18n } from '../i18n';

interface Props {
  /** This list is loaded in the player (playing or paused). */
  active: boolean;
  isPlaying: boolean;
  count: number;
  onToggle: () => void;
  repeat: boolean;
  onRepeatChange: (on: boolean) => void;
}

export function PlayerControls({ active, isPlaying, count, onToggle, repeat, onRepeatChange }: Props) {
  const { t } = useI18n();
  const playing = active && isPlaying;
  const label = playing ? t('player.pause') : active ? t('player.resume') : t('player.playAll');

  return (
    <div className="flex shrink-0 items-center justify-between gap-3">
      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-zinc-600 select-none dark:text-zinc-300">
        <input
          type="checkbox"
          role="switch"
          checked={repeat}
          onChange={(e) => onRepeatChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="relative h-5 w-9 rounded-full bg-zinc-300 transition peer-checked:bg-rose-500 peer-focus-visible:ring-2 peer-focus-visible:ring-rose-500 peer-focus-visible:ring-offset-2 dark:bg-zinc-700 dark:peer-focus-visible:ring-offset-zinc-950 after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-4"
        />
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M17 2l4 4-4 4" />
          <path d="M3 11V9a3 3 0 013-3h15" />
          <path d="M7 22l-4-4 4-4" />
          <path d="M21 13v2a3 3 0 01-3 3H3" />
        </svg>
        {t('player.repeat')}
      </label>

      {count > 0 && (
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={playing}
          className="inline-flex items-center gap-2 rounded-full whitespace-nowrap bg-gradient-to-r from-rose-500 to-indigo-500 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
        >
          <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
            {playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5.14v13.72L19 12 8 5.14z" />}
          </svg>
          {label}
          {!active && <span className="font-semibold text-white/75 tabular-nums">({count})</span>}
        </button>
      )}
    </div>
  );
}
