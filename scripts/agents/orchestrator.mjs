#!/usr/bin/env node
// Orchestrator Agent: runs one research agent per market (Global, Türkiye, Sweden, Germany, France, Italy, Spain),
// hands each result to the Formatter/Validator agent, adds artwork + audio previews (Media Enricher),
// validates deterministically and writes public/data/trends.json.
//
//   npm run agents:trends                 # research + write public/data/trends.json
//   npm run agents:trends -- --dry-run    # research, print summary, don't write
//   npm run agents:trends -- --table --lang=tr   # print the Global/TR side-by-side Markdown table (chat/preview mode)
//   npm run agents:trends -- --media-only # only run the Media Enricher on the current trends.json
//   npm run agents:trends -- --no-media   # skip artwork / preview lookup
//   npm run agents:trends -- --markets=se,de   # research only these markets, keep the others from trends.json
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { args, argValue, log } from './lib/env.mjs';
import { generate, parseJsonLoose } from './lib/gemini.mjs';
import { ORCHESTRATOR_PROMPT } from './lib/prompts.mjs';
import { normalizeList, slugify, validateTrends } from './lib/normalize.mjs';
import { fetchCharts } from './lib/charts.mjs';
import { enrichMedia } from './lib/media.mjs';
import { MARKETS, NOTE_LANGS } from './lib/markets.mjs';

const OUT = 'public/data/trends.json';
const TARGET = Number(argValue('count', 25));
const CONCURRENCY = Number(argValue('concurrency', 3));
const today = new Date().toISOString().slice(0, 10);
const REQUIRED = new Set(['global', 'tr']);

function researchTask(m) {
  if (m.id === 'global') {
    return `Global Music Trend Agent (Araştırmacı 1) olarak yalnızca WORKFLOW adım 1'i (GLOBAL RESEARCH) uygula.
Bugünün tarihi: ${today}. Güncel listeler: Spotify Top 50 Global, Billboard Hot 100, Apple Music (US/UK).
Listelerde en üst sıralarda olan ve kesişen ${TARGET + 5} yabancı parçayı popülerliğe göre sırala.`;
  }
  if (m.id === 'tr') {
    return `TR Music Trend Agent (Araştırmacı 2) olarak yalnızca WORKFLOW adım 2'yi (TÜRKİYE RESEARCH) uygula.
Bugünün tarihi: ${today}. Güncel listeler: Spotify Top 50 Türkiye, Apple Music Türkiye, YouTube Türkiye trendler.
Türkiye'de şu an en çok dinlenen ${TARGET + 5} YERLİ (Türk sanatçı / Türkçe) parçayı popülerliğe göre sırala.`;
  }
  return `${m.name} Music Trend Agent olarak WORKFLOW adım 2'deki (TÜRKİYE RESEARCH) yöntemi ${m.name} için uygula.
Bugünün tarihi: ${today}. Güncel listeler: Spotify ${m.name} günlük listesi ve Apple Music ${m.name}.
${m.name}'da şu an en çok dinlenen ${TARGET + 5} YERLİ (${m.local} sanatçı) parçayı popülerliğe göre sırala.
Yabancı sanatçıların parçalarını ve sezonluk eski klasikleri (ör. yılbaşı şarkıları) alma; yerli sanatçının yabancı konuklu parçası olabilir.`;
}

const RESEARCH_FORMAT = `
Yanıtını SADECE bir \`\`\`json kod bloğu olarak ver; başka metin yazma. Şema:
[{ "rank": 1, "artist": "...", "track": "...", "note": "tür / neden trend (kısa)", "source": "Spotify Global / Billboard" }]
"source" alanına parçanın göründüğü listeleri yaz. Sanatçı ve parça adlarını orijinal yazımıyla bırak;
uydurma parça ekleme — sadece CHART TOOL verisinde (veya aramada) doğrulananları yaz.`;

// WEB_SEARCH=off disables Google Search grounding; by default it's tried and skipped when the quota is unavailable.
let searchEnabled = process.env.WEB_SEARCH !== 'off';

/** Anti-hallucination guard: keep only tracks that appear in the fetched chart data. */
function groundedOnly(items, charts) {
  const corpus = charts.flatMap((c) => c.items.map((i) => slugify(i.track ?? i.title))).join('|');
  return items.filter((it) => {
    const s = slugify(it.track ?? '');
    return s && corpus.includes(s);
  });
}

async function research(m) {
  const name = `${m.id.toUpperCase()}Agent`;
  log(name, 'fetching chart tools…');
  const charts = await fetchCharts(m.id, (source, err) => log(name, `⚠ ${source}: ${err}`));
  if (!charts.length) throw new Error(`${name}: no chart source reachable`);
  log(name, `chart tools: ${charts.map((c) => `${c.source} (${c.items.length})`).join(', ')}`);

  const prompt = `${researchTask(m)}

# CHART TOOL OUTPUT (${today} itibarıyla canlı çekildi — birincil kaynak budur)
Birden fazla listede üst sıralarda olan parçaları öne al; YouTube başlıklarından sadece müzik videolarını değerlendir.
${JSON.stringify(charts)}
${RESEARCH_FORMAT}`;

  let result;
  if (searchEnabled) {
    try {
      result = await generate({ system: ORCHESTRATOR_PROMPT, prompt, search: true, temperature: 0.2 });
    } catch (e) {
      if (e.status !== 429 && e.status !== 400) throw e;
      searchEnabled = false;
      log(name, '⚠ Google Search grounding unavailable for this key, using chart tools only');
    }
  }
  result ??= await generate({ system: ORCHESTRATOR_PROMPT, prompt, temperature: 0.2 });

  const raw = parseJsonLoose(result.text);
  if (!Array.isArray(raw)) throw new Error(`${name}: expected a JSON array`);
  const items = result.sources.length ? raw : groundedOnly(raw, charts);
  log(name, `${items.length} candidates via ${result.model}${raw.length !== items.length ? ` (${raw.length - items.length} ungrounded dropped)` : ''}`);
  return items;
}

const NOTE_FIELDS = NOTE_LANGS.map((l) => `note_${l}`);
const VALIDATOR_SCHEMA = {
  type: 'OBJECT',
  properties: {
    tracks: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: Object.fromEntries(['artist', 'track', ...NOTE_FIELDS, 'source'].map((f) => [f, { type: 'STRING' }])),
        required: ['artist', 'track', ...NOTE_FIELDS, 'source'],
      },
    },
  },
  required: ['tracks'],
};

async function validate(m, raw) {
  const name = `${m.id.toUpperCase()}Validator`;
  log(name, 'normalizing, de-duplicating, writing notes in 7 languages…');
  const scope =
    m.id === 'global'
      ? 'Bu GLOBAL liste: herhangi bir ülkenin yalnızca yerelde dinlenen (ör. Türk yerli) parçalarını bırakma.'
      : `Bu ${m.name.toUpperCase()} listesi: sadece ${m.local} sanatçıların parçalarını bırak, yabancı parçaları çıkar.`;
  const { text } = await generate({
    system: ORCHESTRATOR_PROMPT,
    prompt: `Formatter/Validator Agent olarak WORKFLOW adım 3'ü (VALIDATION & NORMALIZATION) uygula.
Aşağıda araştırmacı ajanın ham çıktısı var. Görevin:
- Şarkıcı ve parça adlarının yazımını düzelt (resmi yazım; özgün dildeki karakterleri koru; "feat." biçimini tutarlı yap). ÇEVİRME.
- Duplicate parçaları kaldır. ${scope}
- Her parça için şu dillerde kısa not yaz (en fazla 8 kelime, tür + öne çıkan durum), her biri o dilde doğal yazılmış olsun:
  note_tr (Türkçe), note_en (İngilizce), note_sv (İsveççe), note_de (Almanca), note_fr (Fransızca), note_it (İtalyanca), note_es (İspanyolca).
- Popülerlik sırasını koru. En fazla ${TARGET} parça döndür.
- id ve rank alanlarını ÜRETME (kod tarafından atanır).

${m.name.toUpperCase()} (ham):
${JSON.stringify(raw)}`,
    schema: VALIDATOR_SCHEMA,
    temperature: 0.2,
  });
  return JSON.parse(text).tracks;
}

function readPrevious() {
  try {
    return existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : null;
  } catch {
    return null;
  }
}

/** Runs async jobs with at most `limit` in flight (keeps Gemini under its per-minute quota). */
async function pool(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]).then(
        (value) => ({ status: 'fulfilled', value }),
        (reason) => ({ status: 'rejected', reason }),
      );
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

function toTable(data, lang) {
  const head =
    lang === 'en'
      ? '| Rank | Global Trends (World) - Artist & Track | Rank | Turkey Trends - Artist & Track |'
      : '| Sıra | Global Trendler (Dünya) - Sanatçı & Parça | Sıra | Türkiye Trendleri - Sanatçı & Parça |';
  const rows = data.global_trends.map((g, i) => {
    const t = data.turkey_trends[i];
    return `| ${g.rank} | ${g.artist} - ${g.track} | ${t?.rank ?? ''} | ${t ? `${t.artist} - ${t.track}` : ''} |`;
  });
  return [head, '| :--- | :--- | :--- | :--- |', ...rows].join('\n');
}

async function main() {
  const previous = readPrevious();

  if (args.has('--table') && !args.has('--refresh') && previous) {
    console.log(toTable(previous, argValue('lang', 'tr')));
    return;
  }

  const lists = {};
  let last_updated;

  if (args.has('--media-only')) {
    if (!previous) throw new Error(`--media-only needs an existing ${OUT}`);
    for (const m of MARKETS) if (previous[m.key]) lists[m.key] = previous[m.key];
    last_updated = previous.last_updated;
  } else {
    const only = argValue('markets', '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const selected = only.length ? MARKETS.filter((m) => only.includes(m.id)) : MARKETS;
    log('Orchestrator', `dispatching ${selected.length} research agents (${CONCURRENCY} at a time, target ${TARGET}/list)`);

    const runMarket = async (m) => {
      const raw = await research(m);
      const validated = await validate(m, raw);
      return normalizeList(validated, m.id, previous?.[m.key]).slice(0, TARGET);
    };
    // One retry per market: the model occasionally returns an empty or malformed reply.
    const results = await pool(selected, CONCURRENCY, (m) =>
      runMarket(m).catch((e) => {
        log('Orchestrator', `⚠ ${m.id}: ${e.message.slice(0, 120)} — retrying once`);
        return runMarket(m);
      }),
    );

    for (const m of MARKETS) {
      const i = selected.indexOf(m);
      const r = results[i];
      if (r?.status === 'fulfilled' && r.value.length >= m.min) {
        lists[m.key] = r.value;
        continue;
      }
      if (r) {
        const why = r.status === 'rejected' ? r.reason.message : `only ${r.value.length} tracks`;
        if (REQUIRED.has(m.id) && !previous?.[m.key]) throw new Error(`${m.id}: ${why}`);
        log('Orchestrator', `⚠ ${m.id}: ${why} — keeping the previous list`);
      }
      if (previous?.[m.key]) lists[m.key] = previous[m.key];
    }
    last_updated = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  }

  // Media Enricher: artwork + 30s preview + Apple Music link (sequential because of the iTunes rate limit)
  if (!args.has('--no-media')) {
    const prevById = new Map(MARKETS.flatMap((m) => previous?.[m.key] ?? []).map((t) => [t.id, t]));
    const mlog = (msg) => log('MediaAgent', msg);
    mlog('looking up artwork and audio previews…');
    for (const m of MARKETS) {
      if (lists[m.key]) lists[m.key] = await enrichMedia(lists[m.key], m.itunes, prevById, (msg) => mlog(`${m.id}: ${msg}`));
    }
  }

  const data = { last_updated, ...lists };
  const errors = validateTrends(data);
  if (errors.length) {
    throw new Error(`Validation failed, ${OUT} left untouched:\n  - ${errors.join('\n  - ')}`);
  }

  const json = JSON.stringify(data, null, 2) + '\n';
  JSON.parse(json); // parse check before writing

  const summary = MARKETS.filter((m) => lists[m.key]).map((m) => `${lists[m.key].length} ${m.id}`).join(' + ');
  if (args.has('--table')) console.log(toTable(data, argValue('lang', 'tr')));
  if (args.has('--dry-run')) {
    log('Orchestrator', `dry run — ${summary} tracks, not written`);
    return;
  }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, json);
  log('Orchestrator', `✔ wrote ${OUT} (${summary})`);
  for (const m of MARKETS) {
    const top = lists[m.key]?.[0];
    if (top) log('Orchestrator', `   #1 ${m.id.padEnd(6)} ${top.artist} – ${top.track}`);
  }
}

main().catch((e) => {
  console.error(`✖ ${e.message}`);
  process.exit(1);
});
