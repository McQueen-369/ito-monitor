/* World event map: d3 + Natural Earth country shapes (bundled locally). */
window.WorldMap = (function () {
  const W = 960, H = 480;
  let svg, gEvents, tip, projection, events = [];

  function sevClass(s) { return 'sev-' + Math.min(5, Math.max(1, Math.round(s || 1))); }

  async function init() {
    svg = d3.select('#worldMap').attr('viewBox', `0 0 ${W} ${H}`).attr('preserveAspectRatio', 'xMidYMid meet');
    tip = document.getElementById('mapTip');
    projection = d3.geoNaturalEarth1().fitExtent([[8, 8], [W - 8, H - 8]], { type: 'Sphere' });
    const path = d3.geoPath(projection);

    svg.append('path').attr('class', 'sphere').attr('d', path({ type: 'Sphere' }));
    svg.append('path').attr('class', 'graticule').attr('d', path(d3.geoGraticule10()));

    try {
      const world = await fetch('assets/vendor/countries-110m.json').then(r => r.json());
      const countries = topojson.feature(world, world.objects.countries);
      svg.append('g').selectAll('path').data(countries.features).join('path')
        .attr('class', 'country').attr('d', path);
      svg.append('path').attr('class', 'borders')
        .attr('d', path(topojson.mesh(world, world.objects.countries, (a, b) => a !== b)));
    } catch (e) {
      console.warn('Map shapes failed to load', e);
    }
    gEvents = svg.append('g').attr('class', 'events');
    svg.on('click', e => { if (e.target.tagName !== 'circle') hideTip(); });
    window.I18N.onChange(() => { draw(); hideTip(); });
  }

  function showTip(ev, d) {
    const I = window.I18N;
    tip.replaceChildren();
    const h = document.createElement('strong');
    h.textContent = I.pick(d, 'title');
    const p = document.createElement('div');
    p.className = 'tip-meta';
    p.textContent = [I.pick(d, 'place'), I.t('cat.' + (d.category || 'other'))].filter(Boolean).join(' · ');
    tip.append(h, p);
    const body = I.pick(d, 'detail');
    if (body) { const b = document.createElement('div'); b.textContent = body; tip.append(b); }
    tip.hidden = false;
    const wrap = document.getElementById('mapWrap').getBoundingClientRect();
    const x = ev.clientX - wrap.left, y = ev.clientY - wrap.top;
    tip.style.left = Math.min(Math.max(8, x + 12), wrap.width - 260) + 'px';
    tip.style.top = Math.max(8, y - 10) + 'px';
  }
  function hideTip() { if (tip) tip.hidden = true; }

  function draw() {
    if (!gEvents) return;
    const valid = events.filter(d => Number.isFinite(+d.lat) && Number.isFinite(+d.lon))
      .sort((a, b) => (a.severity || 0) - (b.severity || 0));
    const sel = gEvents.selectAll('g.ev').data(valid, d => d.id || `${d.lat},${d.lon}`);
    sel.exit().remove();
    const enter = sel.enter().append('g').attr('class', 'ev');
    enter.append('circle').attr('class', 'pulse');
    enter.append('circle').attr('class', 'core');
    const all = enter.merge(sel);
    all.attr('transform', d => { const [x, y] = projection([+d.lon, +d.lat]); return `translate(${x},${y})`; })
      .attr('class', d => `ev ${sevClass(d.severity)}`);
    all.select('circle.core').attr('r', d => 3 + (d.severity || 1) * 1.4)
      .attr('tabindex', 0)
      .attr('aria-label', d => window.I18N.pick(d, 'title'))
      .on('mouseenter click', (e, d) => { e.stopPropagation(); showTip(e, d); })
      .on('focus', (e, d) => { const r = e.target.getBoundingClientRect(); showTip({ clientX: r.x, clientY: r.y }, d); })
      .on('mouseleave blur', hideTip);
    all.select('circle.pulse').attr('r', d => 3 + (d.severity || 1) * 1.4)
      .style('display', d => (d.severity || 0) >= 4 ? null : 'none');
  }

  function setEvents(list) { events = Array.isArray(list) ? list : []; draw(); }

  return { init, setEvents };
})();
