/* Main page logic: language toggle, clock, gauge, summary cards, news feed. */
(function () {
  const I = window.I18N;
  const REFRESH_MS = 60 * 1000;
  let summary = null, news = null, activeCat = 'all';

  const $ = id => document.getElementById(id);
  const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : null);

  async function getJSON(path) {
    const r = await fetch(`${path}?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return r.json();
  }

  /* ---------- clock ---------- */
  function tickClock() {
    const now = new Date();
    $('clock').textContent = now.toLocaleString(I.lang === 'zh' ? 'zh-TW' : 'en-US', {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false
    });
  }

  /* ---------- gauge ---------- */
  function band(score) {
    const cuts = [15, 30, 45, 60, 80];
    let i = 0; while (i < cuts.length && score >= cuts[i]) i++;
    return i;
  }
  function drawGauge(score) {
    const svg = d3.select('#gauge');
    svg.selectAll('*').remove();
    const cx = 100, cy = 105, r = 80;
    const arc = d3.arc().innerRadius(r - 16).outerRadius(r);
    const scale = d3.scaleLinear().domain([0, 100]).range([-Math.PI / 2, Math.PI / 2]);
    const colors = ['#2fbf71', '#9bc53d', '#e8c547', '#f08a3c', '#e5533d', '#b3122e'];
    const stops = [0, 15, 30, 45, 60, 80, 100];
    const g = svg.append('g').attr('transform', `translate(${cx},${cy})`);
    for (let i = 0; i < colors.length; i++) {
      g.append('path').attr('d', arc({ startAngle: scale(stops[i]), endAngle: scale(stops[i + 1]) }))
        .attr('fill', colors[i]).attr('opacity', score == null ? 0.25 : 0.9);
    }
    if (score != null) {
      const a = scale(score) - Math.PI / 2;
      g.append('line').attr('class', 'needle')
        .attr('x1', 0).attr('y1', 0).attr('x2', Math.cos(a) * (r - 6)).attr('y2', Math.sin(a) * (r - 6));
      g.append('circle').attr('class', 'needle-hub').attr('r', 5);
    }
    $('gaugeScore').style.color = score == null ? '' : colors[band(score)];
  }

  /* ---------- summary ---------- */
  function renderSummary() {
    const sev = summary && summary.severity;
    const score = sev && Number.isFinite(+sev.score) ? Math.round(+sev.score) : null;
    drawGauge(score);
    $('gaugeScore').textContent = score == null ? '–' : score;
    $('gaugeLabel').textContent = score == null ? '' : I.t('bands')[band(score)];
    const prev = sev && Number.isFinite(+sev.previous) ? Math.round(+sev.previous) : null;
    if (score != null && prev != null) {
      const d = score - prev;
      $('gaugeDelta').textContent = d > 0 ? I.t('deltaUp', { n: d }) : d < 0 ? I.t('deltaDown', { n: -d }) : I.t('deltaFlat');
      $('gaugeDelta').className = 'gauge-delta ' + (d > 0 ? 'worse' : d < 0 ? 'better' : '');
    } else {
      $('gaugeDelta').textContent = '';
    }
    $('gaugeWhy').textContent = sev ? I.pick(sev, 'rationale') : '';
    $('summaryUpdated').textContent = summary && summary.generated_at
      ? I.t('updated', { t: I.relTime(summary.generated_at) }) : I.t('never');

    const box = $('summaryCards');
    box.replaceChildren();
    const cards = (summary && summary.cards) || [];
    if (!cards.length) {
      const p = document.createElement('p'); p.className = 'empty'; p.textContent = I.t('noSummary');
      box.append(p);
    }
    cards.forEach(c => {
      const el = document.createElement('article');
      el.className = `card sev-border-${Math.min(5, Math.max(1, c.severity || 1))}`;
      const tag = document.createElement('span');
      tag.className = `tag cat-${c.category || 'other'}`;
      tag.textContent = I.t('cat.' + (c.category || 'other'));
      const h = document.createElement('h3'); h.textContent = I.pick(c, 'title');
      const p = document.createElement('p'); p.textContent = I.pick(c, 'body');
      el.append(tag, h, p);
      box.append(el);
    });

    window.WorldMap.setEvents((summary && summary.events) || []);
  }

  /* ---------- news ---------- */
  function renderNews() {
    const items = (news && news.items) || [];
    $('newsUpdated').textContent = news && news.generated_at
      ? I.t('updated', { t: I.relTime(news.generated_at) }) : I.t('never');

    const cats = ['all', ...Array.from(new Set(items.map(x => x.category || 'other')))];
    const filters = $('newsFilters');
    filters.replaceChildren(...cats.map(c => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (c === activeCat ? ' active' : '') + (c !== 'all' ? ` cat-${c}` : '');
      b.textContent = c === 'all' ? I.t('all') : I.t('cat.' + c);
      b.addEventListener('click', () => { activeCat = c; renderNews(); });
      return b;
    }));

    const list = $('newsList');
    list.replaceChildren();
    const shown = items.filter(x => activeCat === 'all' || (x.category || 'other') === activeCat).slice(0, 250);
    if (!shown.length) {
      const li = document.createElement('li'); li.className = 'empty'; li.textContent = I.t('noNews');
      list.append(li);
    }
    shown.forEach(x => {
      const li = document.createElement('li');
      const meta = document.createElement('div'); meta.className = 'news-meta';
      const tag = document.createElement('span');
      tag.className = `tag cat-${x.category || 'other'}`;
      tag.textContent = I.t('cat.' + (x.category || 'other'));
      const src = document.createElement('span'); src.textContent = x.source || '';
      const when = document.createElement('time'); when.dateTime = x.published || '';
      when.textContent = x.published ? I.relTime(x.published) : '';
      meta.append(tag, src, when);
      const title = (I.lang === 'zh' && x.title_zh) ? x.title_zh : x.title;
      const url = safeUrl(x.link);
      const a = document.createElement(url ? 'a' : 'span');
      a.className = 'news-title';
      a.textContent = title;
      if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      li.append(meta, a);
      list.append(li);
    });
  }

  async function refresh() {
    const [s, n] = await Promise.allSettled([getJSON('data/summary.json'), getJSON('data/news.json')]);
    if (s.status === 'fulfilled') summary = s.value; else console.warn(s.reason);
    if (n.status === 'fulfilled') news = n.value; else console.warn(n.reason);
    renderSummary();
    renderNews();
  }

  function updateLangButton() { $('langBtn').textContent = I.lang === 'zh' ? 'EN' : '中文'; }

  document.addEventListener('DOMContentLoaded', async () => {
    I.apply();
    updateLangButton();
    $('langBtn').addEventListener('click', () => I.setLang(I.lang === 'zh' ? 'en' : 'zh'));
    I.onChange(() => { updateLangButton(); tickClock(); renderSummary(); renderNews(); });
    tickClock(); setInterval(tickClock, 15000);
    window.Tickers.init();
    await window.WorldMap.init();
    await refresh();
    setInterval(refresh, REFRESH_MS);
  });
})();
