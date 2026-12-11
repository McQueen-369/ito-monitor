/* UI strings. zh = Traditional Chinese, Taiwan wording. */
window.I18N = (function () {
  const STRINGS = {
    en: {
      tagline: 'Markets · World events · Situation summary',
      watchlist: 'Watchlist',
      add: 'Add',
      reset: 'Reset',
      addPlaceholder: 'Add ticker, e.g. NASDAQ:NVDA',
      tickerNote: 'Charts by TradingView. Some prices may be delayed. Click × to remove a ticker; your list is saved in this browser only.',
      remove: 'Remove',
      mapTitle: 'World Event Map',
      sevLow: 'Low', sevMid: 'Elevated', sevHigh: 'Severe',
      summaryTitle: 'Situation Summary',
      gaugeTitle: 'Global Stress Index',
      gaugeNote: '0 = calm · 100 = systemic collapse. AI estimate from headlines, not a measured statistic.',
      bands: ['Calm', 'Guarded', 'Elevated', 'High', 'Severe', 'Critical'],
      deltaUp: 'up {n} since last update', deltaDown: 'down {n} since last update', deltaFlat: 'unchanged since last update',
      aiNotice: 'AI-generated summary from public news headlines. May contain errors. Not financial advice.',
      newsTitle: 'News Feed',
      all: 'All',
      cat: { conflict: 'Conflict', markets: 'Markets', crypto: 'Crypto', energy: 'Energy', politics: 'Politics', tech: 'Tech', disaster: 'Disaster', health: 'Health', other: 'Other' },
      updated: 'Updated {t}',
      never: 'Waiting for first update',
      noSummary: 'No summary yet. It will appear after the first scheduled update runs (needs OPENAI_API_KEY in the repo secrets).',
      noNews: 'No news yet. It will appear after the first scheduled update runs.',
      minsAgo: '{n} min ago', hoursAgo: '{n} h ago', daysAgo: '{n} d ago', justNow: 'just now',
      disclaimer: 'For information only. Nothing on this page is financial, investment or trading advice. Do your own research.',
      credits: 'Market widgets © TradingView. Headlines link to their original publishers. Map data: Natural Earth.'
    },
    zh: {
      tagline: '市場行情 · 全球事件 · 情勢摘要',
      watchlist: '自選清單',
      add: '新增',
      reset: '重設',
      addPlaceholder: '新增代號，例如 NASDAQ:NVDA',
      tickerNote: '圖表由 TradingView 提供，部分報價可能延遲。點擊 × 可移除代號；清單僅儲存在此瀏覽器。',
      remove: '移除',
      mapTitle: '全球事件地圖',
      sevLow: '低', sevMid: '升高', sevHigh: '嚴重',
      summaryTitle: '情勢摘要',
      gaugeTitle: '全球壓力指數',
      gaugeNote: '0 = 平靜 · 100 = 系統性崩潰。此為 AI 根據新聞標題所做的估計，並非實測統計數據。',
      bands: ['平靜', '留意', '升高', '偏高', '嚴重', '危急'],
      deltaUp: '較上次更新上升 {n}', deltaDown: '較上次更新下降 {n}', deltaFlat: '與上次更新持平',
      aiNotice: '本摘要由 AI 根據公開新聞標題產生，可能有誤，不構成任何投資建議。',
      newsTitle: '新聞快訊',
      all: '全部',
      cat: { conflict: '衝突', markets: '市場', crypto: '加密貨幣', energy: '能源', politics: '政治', tech: '科技', disaster: '災害', health: '健康', other: '其他' },
      updated: '更新於 {t}',
      never: '等待首次更新',
      noSummary: '尚無摘要。首次排程更新執行後就會顯示（需在儲存庫 Secrets 設定 OPENAI_API_KEY）。',
      noNews: '尚無新聞。首次排程更新執行後就會顯示。',
      minsAgo: '{n} 分鐘前', hoursAgo: '{n} 小時前', daysAgo: '{n} 天前', justNow: '剛剛',
      disclaimer: '本頁內容僅供參考，不構成任何財務、投資或交易建議，請自行研究判斷。',
      credits: '行情小工具 © TradingView。新聞標題連結至原始發布者。地圖資料：Natural Earth。'
    }
  };

  const KEY = 'ito.lang';
  let lang = localStorage.getItem(KEY) || 'zh';
  if (!STRINGS[lang]) lang = 'zh';
  const listeners = [];

  function t(key, vars) {
    let s = key.split('.').reduce((o, k) => (o ? o[k] : undefined), STRINGS[lang]);
    if (s === undefined) s = key.split('.').reduce((o, k) => (o ? o[k] : undefined), STRINGS.en);
    if (typeof s === 'string' && vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : ''));
    return s;
  }

  function apply() {
    document.documentElement.lang = lang === 'zh' ? 'zh-Hant-TW' : 'en';
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  }

  function setLang(next) {
    lang = next;
    localStorage.setItem(KEY, lang);
    apply();
    listeners.forEach(fn => fn(lang));
  }

  /* Pick the right language field from a data object: obj.title_en / obj.title_zh */
  function pick(obj, field) {
    if (!obj) return '';
    return obj[`${field}_${lang}`] || obj[`${field}_en`] || obj[field] || '';
  }

  function relTime(iso) {
    if (!iso) return t('never');
    const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return t('justNow');
    if (mins < 60) return t('minsAgo', { n: mins });
    if (mins < 60 * 48) return t('hoursAgo', { n: Math.round(mins / 60) });
    return t('daysAgo', { n: Math.round(mins / 1440) });
  }

  return {
    t, apply, pick, relTime, setLang,
    get lang() { return lang; },
    onChange(fn) { listeners.push(fn); }
  };
})();
