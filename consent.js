/* callery.co.uk cookie consent + Google Analytics (GA4).
   Google's tag is only loaded after the visitor presses "Accept". Until then nothing is sent to Google
   and no analytics cookies are set. The choice is kept in localStorage ("callery-consent") for a year.
   Anyone can change their mind from the cookie policy page (/cookies/), which calls calleryCookieSettings(). */
(function () {
  var GA_ID = 'G-S59YKYE659', KEY = 'callery-consent', YEAR = 365 * 864e5;
  if (window.top !== window.self) return;            // not inside frames (e.g. the home hub)

  function read() {
    try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); return c && Date.now() - c.t < YEAR ? c.v : null; }
    catch (e) { return null; }
  }
  function store(v) { try { localStorage.setItem(KEY, JSON.stringify({ v: v, t: Date.now() })); } catch (e) {} }

  var loaded = false;
  function loadGA() {
    if (loaded) return; loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
    gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    gtag('js', new Date());
    gtag('config', GA_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
    var s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
  }
  function clearGA() {                                // remove _ga cookies on every domain level they could sit on
    var host = location.hostname, doms = ['', host, '.' + host, '.' + host.split('.').slice(-2).join('.')];
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim();
      if (/^_ga/.test(n)) doms.forEach(function (d) {
        document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + (d ? '; domain=' + d : '');
      });
    });
  }

  var css = '#cc-bar{position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;max-width:420px;margin:0 auto 0 0;' +
    'background:#0f1b33;color:#f4f1e8;border:2px solid #ffcd00;border-radius:14px;padding:16px 18px;' +
    'font:15px/1.45 Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35)}' +
    '#cc-bar p{margin:0 0 12px}#cc-bar a{color:#ffcd00}#cc-bar .cc-b{display:flex;gap:10px;flex-wrap:wrap}' +
    '#cc-bar button{flex:1 1 140px;font:600 15px/1 Inter,system-ui,sans-serif;padding:11px 14px;border-radius:10px;cursor:pointer;' +
    'border:2px solid #ffcd00;background:#ffcd00;color:#0f1b33}#cc-bar button.cc-no{background:transparent;color:#f4f1e8}' +
    '#cc-bar button:focus-visible{outline:3px solid #fff;outline-offset:2px}';

  function banner() {
    if (document.getElementById('cc-bar')) return;
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var d = document.createElement('div');
    d.id = 'cc-bar'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Cookie choice');
    d.innerHTML = '<p><strong>Cookies?</strong> Can I use Google Analytics cookies to count visits and see which pages get read? ' +
      'No ads, nothing sold. <a href="/cookies/">Cookie policy</a></p>' +
      '<div class="cc-b"><button type="button" class="cc-no">No thanks</button><button type="button" class="cc-yes">Accept</button></div>';
    document.body.appendChild(d);
    d.querySelector('.cc-yes').onclick = function () { store('granted'); d.remove(); loadGA(); };
    d.querySelector('.cc-no').onclick = function () {
      var was = loaded; store('denied'); d.remove(); clearGA(); if (was) location.reload();
    };
  }

  window.calleryCookieSettings = banner;
  function start() { var v = read(); if (v === 'granted') loadGA(); else if (v !== 'denied') banner(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
