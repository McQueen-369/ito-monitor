// Fetch public RSS/Atom feeds and write data/news.json.
// Run: node scripts/fetch_news.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { XMLParser } from 'fast-xml-parser';

const ROOT = new URL('..', import.meta.url);
const FEEDS = new URL('data/feeds.json', ROOT);
const OUT = new URL('data/news.json', ROOT);
const UA = 'ito-monitor/1.0 (personal news dashboard; RSS reader)';

const CATEGORIES = [
  ['crypto', /\b(bitcoin|btc|crypto|ethereum|stablecoin|blockchain|etf inflows?|coinbase|binance)\b/i],
  ['conflict', /\b(war|missile|strike[sd]?|troops|military|attack|killed|ceasefire|invasion|drone|shelling|hostage|militant|bomb|nato|insurgent|clashes?)\b/i],
  ['disaster', /\b(earthquake|quake|flood|hurricane|typhoon|cyclone|wildfire|tsunami|volcano|landslide|storm|drought|heatwave)\b/i],
  ['health', /\b(outbreak|virus|pandemic|epidemic|vaccine|disease|cholera|measles|bird flu|h5n1|who says)\b/i],
  ['energy', /\b(oil|opec|crude|brent|gas prices?|natural gas|lng|pipeline|power grid|nuclear plant|energy)\b/i],
  ['markets', /\b(stocks?|shares|market|nasdaq|dow|s&p|fed|interest rates?|inflation|bond|yields?|tariffs?|earnings|gdp|recession|central bank|dollar|gold|ipo)\b/i],
  ['tech', /\b(ai|artificial intelligence|chip|semiconductor|nvidia|tsmc|apple|google|microsoft|openai|anthropic|cyber|hack(ers|ed)?|data centre|data center)\b/i],
  ['politics', /\b(election|president|prime minister|parliament|congress|senate|minister|government|vote|sanctions?|diplomat|summit|coup|protest)\b/i]
];

export function categorize(text) {
  for (const [cat, re] of CATEGORIES) if (re.test(text)) return cat;
  return 'other';
}

const textOf = v => {
  if (v == null) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return textOf(v[0]);
  return textOf(v['#text'] ?? v['@_href'] ?? '');
};
const clean = s => textOf(s).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const asArray = v => (v == null ? [] : Array.isArray(v) ? v : [v]);

function atomLink(link) {
  const links = asArray(link);
  const alt = links.find(l => typeof l === 'object' && (!l['@_rel'] || l['@_rel'] === 'alternate')) || links[0];
  return typeof alt === 'object' ? alt['@_href'] : textOf(alt);
}

export function parseFeed(xml, source) {
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', removeNSPrefix: true, processEntities: true, htmlEntities: true });
  const doc = parser.parse(xml);
  let raw = [];
  if (doc.rss?.channel) raw = asArray(doc.rss.channel.item);
  else if (doc.RDF) raw = asArray(doc.RDF.item);
  else if (doc.feed) raw = asArray(doc.feed.entry);

  return raw.map(it => {
    const title = clean(it.title);
    const link = (doc.feed ? atomLink(it.link) : textOf(it.link)) || textOf(it.guid) || '';
    const date = textOf(it.pubDate || it.published || it.updated || it.date);
    const summary = clean(it.description || it.summary || '').slice(0, 300);
    const published = date && !isNaN(new Date(date)) ? new Date(date).toISOString() : null;
    return { title, link: link.trim(), source, published, summary };
  }).filter(x => x.title && /^https?:\/\//i.test(x.link));
}

export const idFor = x => createHash('sha1').update(x.link || x.title).digest('hex').slice(0, 12);
const normTitle = t => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

async function fetchText(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' }, signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } finally { clearTimeout(timer); }
}

export function merge(lists, previous, { maxAgeHours = 48, now = Date.now() } = {}) {
  const prevById = new Map((previous?.items || []).map(x => [x.id, x]));
  const seen = new Set();
  const out = [];
  for (const x of lists.flat()) {
    const key = normTitle(x.title);
    if (seen.has(key)) continue;
    seen.add(key);
    const published = x.published || null;
    if (published && now - new Date(published).getTime() > maxAgeHours * 3600e3) continue;
    const id = idFor(x);
    const prev = prevById.get(id);
    out.push({
      id,
      title: x.title,
      ...(prev?.title_zh ? { title_zh: prev.title_zh } : {}),
      link: x.link,
      source: x.source,
      published,
      category: categorize(`${x.title} ${x.summary || ''}`),
      summary: x.summary || ''
    });
  }
  out.sort((a, b) => (b.published || '').localeCompare(a.published || ''));
  return out;
}

async function main() {
  const cfg = JSON.parse(await readFile(FEEDS, 'utf8'));
  let previous = null;
  try { previous = JSON.parse(await readFile(OUT, 'utf8')); } catch { /* first run */ }

  const results = await Promise.allSettled(cfg.feeds.map(async f => {
    const xml = await fetchText(f.url);
    return parseFeed(xml, f.source).slice(0, cfg.max_items_per_feed || 40);
  }));
  const lists = [];
  const status = [];
  results.forEach((r, i) => {
    const src = cfg.feeds[i].source;
    if (r.status === 'fulfilled') { lists.push(r.value); status.push({ source: src, ok: true, count: r.value.length }); }
    else { status.push({ source: src, ok: false, error: String(r.reason?.message || r.reason) }); }
  });
  status.forEach(s => console.log(s.ok ? `ok   ${s.source}: ${s.count}` : `FAIL ${s.source}: ${s.error}`));

  const items = merge(lists, previous, { maxAgeHours: cfg.max_age_hours || 48 });
  if (!items.length && previous?.items?.length) {
    console.error('No items fetched; keeping previous news.json');
    return;
  }
  await writeFile(OUT, JSON.stringify({ generated_at: new Date().toISOString(), feeds: status, items }, null, 1) + '\n');
  console.log(`Wrote ${items.length} items`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch(e => { console.error(e); process.exit(1); });
}
