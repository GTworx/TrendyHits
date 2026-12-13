import { LANGS, LANG_NAMES, useI18n, type Lang } from '../i18n';

export function LanguageSwitcher() {
  const { t, lang, setLang } = useI18n();

  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{t('lang.switch')}</span>
      <svg
        className="pointer-events-none absolute left-2.5 h-4 w-4 text-zinc-400"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
      </svg>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        title={t('lang.switch')}
        className="appearance-none rounded-full border border-zinc-200 bg-white py-1.5 pr-8 pl-8 text-xs font-semibold text-zinc-700 transition hover:border-zinc-300 focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-700"
      >
        {LANGS.map((l) => (
          <option key={l} value={l} lang={l}>
            {LANG_NAMES[l]}
          </option>
        ))}
      </select>
      <svg className="pointer-events-none absolute right-2.5 h-3 w-3 text-zinc-400" viewBox="0 0 12 12" aria-hidden="true">
        <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </label>
  );
}
