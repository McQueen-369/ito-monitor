import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, categorize, merge, idFor } from '../scripts/fetch_news.mjs';
import { sanitize, buildUserMessage } from '../scripts/summarize.mjs';

const RSS = `<?xml version="1.0"?><rss version="2.0"><channel><title>T</title>
<item><title><![CDATA[Missile strike hits port city]]></title><link>https://example.com/a</link>
<pubDate>Thu, 10 Dec 2026 10:00:00 GMT</pubDate><description>&lt;p&gt;Details &amp; more&lt;/p&gt;</description></item>
<item><title>Bitcoin climbs as ETF inflows rise</title><link>https://example.com/b</link><pubDate>Thu, 10 Dec 2026 11:00:00 GMT</pubDate></item>
<item><title>Bad link item</title><link>javascript:alert(1)</link></item>
</channel></rss>`;

const ATOM = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
<entry><title>Typhoon nears coast</title><link rel="alternate" href="https://example.com/c"/><updated>2026-12-10T12:00:00Z</updated><summary>Storm</summary></entry>
</feed>`;

const RDF = `<?xml version="1.0"?><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<item><title>Parliament passes budget</title><link>https://example.com/d</link><dc:date>2026-12-10T09:00:00Z</dc:date></item>
</rdf:RDF>`;

test('parses RSS, drops non-http links, strips HTML', () => {
  const items = parseFeed(RSS, 'S');
  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'Missile strike hits port city');
  assert.equal(items[0].summary, 'Details & more');
  assert.equal(items[0].published, '2026-12-10T10:00:00.000Z');
});

test('parses Atom and RDF', () => {
  assert.equal(parseFeed(ATOM, 'A')[0].link, 'https://example.com/c');
  const rdf = parseFeed(RDF, 'R');
  assert.equal(rdf[0].title, 'Parliament passes budget');
  assert.equal(rdf[0].published, '2026-12-10T09:00:00.000Z');
});

test('categorizes headlines', () => {
  assert.equal(categorize('Missile strike hits port city'), 'conflict');
  assert.equal(categorize('Bitcoin climbs as ETF inflows rise'), 'crypto');
  assert.equal(categorize('Typhoon nears coast'), 'disaster');
  assert.equal(categorize('Nice weather for a picnic'), 'other');
});

test('merge dedupes, sorts newest first, drops old, keeps translations', () => {
  const now = Date.parse('2026-12-11T00:00:00Z');
  const a = parseFeed(RSS, 'S');
  const prev = { items: [{ id: idFor(a[1]), title_zh: '比特幣上漲' }] };
  const old = { title: 'Old story', link: 'https://example.com/old', source: 'S', published: '2026-12-01T00:00:00Z' };
  const out = merge([a, a, [old]], prev, { maxAgeHours: 48, now });
  assert.equal(out.length, 2);
  assert.equal(out[0].title, 'Bitcoin climbs as ETF inflows rise');
  assert.equal(out[0].title_zh, '比特幣上漲');
});

test('sanitize clamps score step, filters bad events and categories', () => {
  const raw = {
    severity: { score: 95, rationale_en: 'x', rationale_zh: 'y' },
    cards: [{ category: 'nonsense', severity: 9, title_en: 'T', title_zh: '標', body_en: 'B', body_zh: '內' }],
    events: [
      { title_en: 'ok', lat: 25.03, lon: 121.56, severity: 3, category: 'politics' },
      { title_en: 'bad lat', lat: 200, lon: 0 },
      { title_en: 'no coords' }
    ],
    translations: [{ id: 'abc', title_zh: '翻譯' }, { id: 5, title_zh: 'bad' }]
  };
  const { summary, translations } = sanitize(raw, { severity: { score: 40 }, history: [] });
  assert.equal(summary.severity.score, 55);
  assert.equal(summary.severity.previous, 40);
  assert.equal(summary.cards[0].category, 'other');
  assert.equal(summary.cards[0].severity, 5);
  assert.equal(summary.events.length, 1);
  assert.equal(translations.length, 1);
  assert.equal(summary.history.length, 1);
});

test('first run has no clamp', () => {
  const { summary } = sanitize({ severity: { score: 72 } }, null);
  assert.equal(summary.severity.score, 72);
  assert.equal(summary.severity.previous, null);
});

test('user message marks untranslated headlines', () => {
  const msg = buildUserMessage({ items: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B', title_zh: '乙' }] }, null);
  assert.match(msg, /"id":"a".*"translate":true/);
  assert.match(msg, /"id":"b".*"translate":false/);
});
