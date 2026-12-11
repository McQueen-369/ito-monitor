/* Watchlist tiles using TradingView "Mini Symbol Overview" embed widgets.
   The list is stored per browser in localStorage. */
window.Tickers = (function () {
  const KEY = 'ito.watchlist.v1';
  const WIDGET_SRC = 'https://s3.tradingview.com/external-embedding/embed-widget-mini-symbol-overview.js';

  // SPX: TradingView does not allow the S&P 500 index itself in free widgets,
  // so we use FOREXCOM's S&P 500 CFD, which tracks it closely.
  const DEFAULTS = [
    { symbol: 'COINBASE:BTCUSD', label_en: 'Bitcoin', label_zh: '比特幣' },
    { symbol: 'OANDA:XAUUSD', label_en: 'Gold', label_zh: '黃金' },
    { symbol: 'OANDA:XAGUSD', label_en: 'Silver', label_zh: '白銀' },
    { symbol: 'NASDAQ:APLD', label_en: 'Applied Digital', label_zh: 'Applied Digital' },
    { symbol: 'NASDAQ:IBIT', label_en: 'iShares Bitcoin ETF', label_zh: 'iShares 比特幣 ETF' },
    { symbol: 'NASDAQ:ANT', label_en: 'Anthropic', label_zh: 'Anthropic' },
    { symbol: 'FOREXCOM:SPXUSD', label_en: 'S&P 500 (CFD)', label_zh: '標普 500（差價合約）' }
  ];

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (Array.isArray(saved) && saved.length) return saved;
    } catch (_) { /* ignore bad data */ }
    return DEFAULTS.slice();
  }
  function save(list) { localStorage.setItem(KEY, JSON.stringify(list)); }

  let list = load();
  let grid;

  function normalize(raw) {
    return raw.trim().toUpperCase().replace(/\s+/g, '');
  }

  function tile(item) {
    const I = window.I18N;
    const el = document.createElement('div');
    el.className = 'ticker-tile';

    const head = document.createElement('div');
    head.className = 'ticker-head';
    const name = document.createElement('span');
    name.className = 'ticker-name';
    name.textContent = I.pick(item, 'label') || item.symbol;
    const sym = document.createElement('span');
    sym.className = 'ticker-sym';
    sym.textContent = item.symbol;
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'ticker-del';
    del.textContent = '×';
    del.title = I.t('remove');
    del.setAttribute('aria-label', `${I.t('remove')} ${item.symbol}`);
    del.addEventListener('click', () => {
      list = list.filter(x => x.symbol !== item.symbol);
      save(list);
      render();
    });
    head.append(name, sym, del);

    const box = document.createElement('div');
    box.className = 'tradingview-widget-container ticker-widget';
    const inner = document.createElement('div');
    inner.className = 'tradingview-widget-container__widget';
    const s = document.createElement('script');
    s.type = 'text/javascript';
    s.src = WIDGET_SRC;
    s.async = true;
    s.textContent = JSON.stringify({
      symbol: item.symbol,
      width: '100%',
      height: '100%',
      locale: I.lang === 'zh' ? 'zh_TW' : 'en',
      dateRange: '1D',
      colorTheme: 'dark',
      isTransparent: true,
      autosize: true,
      largeChartUrl: '',
      noTimeScale: true,
      chartOnly: false
    });
    box.append(inner, s);

    el.append(head, box);
    return el;
  }

  function render() {
    grid.replaceChildren(...list.map(tile));
  }

  function init() {
    grid = document.getElementById('tickerGrid');
    const form = document.getElementById('addTickerForm');
    const input = document.getElementById('addTickerInput');
    form.addEventListener('submit', e => {
      e.preventDefault();
      const symbol = normalize(input.value);
      if (!symbol || !/^[A-Z0-9:._!-]{1,40}$/.test(symbol)) return;
      if (!list.some(x => x.symbol === symbol)) {
        list.push({ symbol });
        save(list);
        render();
      }
      input.value = '';
    });
    document.getElementById('resetTickers').addEventListener('click', () => {
      list = DEFAULTS.slice();
      save(list);
      render();
    });
    window.I18N.onChange(render);
    render();
  }

  return { init };
})();
