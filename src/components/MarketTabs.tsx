import { useRef, type KeyboardEvent } from 'react';
import { useI18n } from '../i18n';
import type { Market, MarketId } from '../markets';

interface Props {
  markets: Market[];
  selected: MarketId;
  onSelect: (id: MarketId) => void;
  /** Market whose list is loaded in the player, and whether it's audible right now. */
  playingMarket: string | null;
  isPlaying: boolean;
}

export const tabId = (id: MarketId) => `tab-${id}`;
export const panelId = (id: MarketId) => `panel-${id}`;

function Equalizer({ animate }: { animate: boolean }) {
  return (
    <span aria-hidden="true" className="flex h-3 items-end gap-px">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`w-0.5 rounded-full bg-current ${animate ? 'animate-eq' : 'h-1.5'}`}
          style={animate ? { animationDelay: `${i * 0.18}s` } : undefined}
        />
      ))}
    </span>
  );
}

export function MarketTabs({ markets, selected, onSelect, playingMarket, isPlaying }: Props) {
  const { t } = useI18n();
  const refs = useRef(new Map<MarketId, HTMLButtonElement>());

  // WAI-ARIA tabs: arrow keys / Home / End move between tabs
  function onKeyDown(e: KeyboardEvent) {
    const i = markets.findIndex((m) => m.id === selected);
    const next =
      e.key === 'ArrowRight' ? (i + 1) % markets.length
      : e.key === 'ArrowLeft' ? (i - 1 + markets.length) % markets.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? markets.length - 1
      : -1;
    if (next < 0) return;
    e.preventDefault();
    const id = markets[next].id;
    onSelect(id);
    refs.current.get(id)?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={t('lists.countries')}
      onKeyDown={onKeyDown}
      className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 py-1 sm:mx-0 sm:min-w-0 sm:flex-1 sm:flex-wrap sm:overflow-visible sm:px-0"
    >
      {markets.map((m) => {
        const active = m.id === selected;
        return (
          <button
            key={m.id}
            ref={(el) => {
              if (el) refs.current.set(m.id, el);
              else refs.current.delete(m.id);
            }}
            id={tabId(m.id)}
            role="tab"
            type="button"
            aria-selected={active}
            aria-controls={panelId(m.id)}
            tabIndex={active ? 0 : -1}
            onClick={() => onSelect(m.id)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap transition focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:outline-none ${
              active
                ? 'bg-zinc-900 text-white shadow-sm dark:bg-white dark:text-zinc-900'
                : 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white'
            }`}
          >
            <span aria-hidden="true">{m.flag}</span>
            {t(m.name)}
            {playingMarket === m.id && (
              <span className={active ? 'text-rose-300 dark:text-rose-500' : 'text-rose-500'}>
                <Equalizer animate={isPlaying} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
