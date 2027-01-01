/* Callery News 60 — automatic birthday news channel.
   Everything time-related (elapsed time, total days, Dad's age, counters) is worked out live here. */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n).toLocaleString('en-GB');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const TZ = 'Europe/London';
const CLOCK_PARAM = new URLSearchParams(location.search).get('clock');
const OFFSET = (() => { if (!CLOCK_PARAM) return 0; const [h, m, sec] = CLOCK_PARAM.split(':').map(Number); return Date.UTC(2026, 11, 31, h || 0, m || 0, sec || 0) - Date.now(); })();
const NOW = () => Date.now() + OFFSET;

let D = {};            // loaded data
let dataSig = '';
let CFG;

/* ================= time ================= */
// Today's date in the UK, as {y,m,d}
function ukParts(t = new Date(NOW())) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(t).map(x => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second };
}
const dayNum = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / 864e5);
const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
function parseDate(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return { y, m: m || null, d: d || null, prec: d ? 'day' : m ? 'month' : 'year' };
}
function ymd(a, b) { // whole years, months, days from a to b (b >= a)
  let y = b.y - a.y, m = b.m - a.m, d = b.d - a.d;
  if (d < 0) { m--; d += daysIn(b.m === 1 ? b.y - 1 : b.y, b.m === 1 ? 12 : b.m - 1); }
  if (m < 0) { y--; m += 12; }
  return { y, m, d };
}
// Earliest and latest possible day of a (possibly imprecise) date
function bounds(s, within) {
  if (within) { const a = parseDate(within[0]), b = parseDate(within[1]); return [a, b]; }
  const p = parseDate(s);
  if (p.prec === 'day') return [p, p];
  if (p.prec === 'month') return [{ y: p.y, m: p.m, d: 1 }, { y: p.y, m: p.m, d: daysIn(p.y, p.m) }];
  return [{ y: p.y, m: 1, d: 1 }, { y: p.y, m: 12, d: 31 }];
}
function birth() { return parseDate(CFG.birth.date); }
function ageOn(x) { const b = birth(); let a = x.y - b.y; if (x.m < b.m || (x.m === b.m && x.d < b.d)) a--; return a; }
function ageText(s, within) {
  const [a, b] = bounds(s, within), lo = ageOn(a), hi = ageOn(b);
  if (dayNum(b.y, b.m, b.d) < dayNum(birth().y, birth().m, birth().d)) return 'Not born yet';
  if (lo < 0) return 'Not born yet';
  if (lo === hi || (b.m === 12 && b.d === 31 && ageOn({ y: b.y, m: 12, d: 30 }) === lo)) return lo === 0 ? 'Not yet 1' : `Aged ${lo}`;
  return `Aged ${Math.max(lo, 0)}–${hi}`;
}
function prettyDate(s, label) {
  if (label) return label;
  const p = parseDate(s);
  if (p.prec === 'day') return `${p.d} ${MONTHS[p.m - 1]} ${p.y}`;
  if (p.prec === 'month') return `${MONTHS[p.m - 1]} ${p.y}`;
  return String(p.y);
}
function precisionNote(s, label) {
  const p = parseDate(s);
  if (p.prec === 'day') return '';
  return p.prec === 'month' ? 'Exact day not recorded' : (label ? 'Exact dates not recorded' : 'Exact date not recorded');
}
function elapsed(s, within) {
  const t = ukParts(), today = { y: t.y, m: t.m, d: t.d }, tn = dayNum(t.y, t.m, t.d);
  const [a, b] = bounds(s, within), p = parseDate(s);
  const dMax = tn - dayNum(a.y, a.m, a.d), dMin = tn - dayNum(b.y, b.m, b.d);
  if (p.prec === 'day' && !within) {
    const e = ymd(a, today);
    const parts = [];
    parts.push(`${e.y} year${e.y === 1 ? '' : 's'}`); parts.push(`${e.m} month${e.m === 1 ? '' : 's'}`); parts.push(`${e.d} day${e.d === 1 ? '' : 's'}`);
    return { ymd: parts.join(', '), days: fmt(dMax), future: dMax < 0 };
  }
  const e1 = ymd(b, today), e2 = ymd(a, today);
  const ytxt = e1.y === e2.y ? `${e1.y} years` : `${e1.y}–${e2.y} years`;
  let mtxt = '';
  if (p.prec === 'month' && !within) mtxt = e1.y === e2.y && e1.m === e2.m ? `, ${e1.m} month${e1.m === 1 ? '' : 's'}` : `, ${e1.m}–${e2.m} months`;
  return { ymd: `About ${ytxt}${mtxt}`, days: `${fmt(dMin)} – ${fmt(dMax)}`, future: dMin < 0 };
}
function eraOf(y) { return y < 1970 ? 'e60' : y < 1980 ? 'e70' : y < 1990 ? 'e80' : y < 2000 ? 'e90' : y < 2010 ? 'e00' : 'e10'; }

/* ================= original artwork (no photos needed) ================= */
const PAL = {
  space: ['#0b1030', '#2b2f6b'], royal: ['#3b1460', '#7a2fb0'], politics: ['#10224d', '#2d4b8f'], sport: ['#0e4d23', '#2f8f45'], leeds: ['#0f2f7a', '#1d4fb8'],
  science: ['#06343e', '#0f7a8a'], tech: ['#141a2e', '#33406e'], tv: ['#2b1d0e', '#6b4a22'], culture: ['#4a0f2e', '#a3245f'], aviation: ['#0b3a66', '#5aa0db'],
  money: ['#1f3b14', '#4f8a2b'], everyday: ['#3d2a10', '#a8742a'], uk: ['#10224d', '#c8102e'], world: ['#0a2b3d', '#1f6c8f'], sad: ['#1b2130', '#3b4660']
};
function sportKind(t) {
  t = (t || '').toLowerCase();
  if (/wimbledon|tennis|us open/.test(t)) return 'tennis';
  if (/ashes|cricket|headingley|lord's|test /.test(t)) return 'cricket';
  if (/rugby/.test(t)) return 'rugby';
  if (/football|cup|league|goal|euro|wembley|champions|premier|lionesses|celtic|maradona|gazza|germany 1/.test(t)) return 'football';
  return 'trophy';
}
function art(cat, year, sensitive, words) {
  let key = sensitive ? 'sad' : (PAL[cat] ? cat : 'uk');
  const sk = key === 'sport' ? sportKind(words) : 'football';
  const [c1, c2] = PAL[key];
  const W = 1020, H = 640;
  let sym = '';
  const stars = n => Array.from({ length: n }, (_, i) => `<circle cx="${(i * 137) % W}" cy="${(i * 89) % 380}" r="${1 + (i % 3)}" fill="#fff" opacity="${.3 + (i % 5) / 8}"/>`).join('');
  switch (key) {
    case 'space': sym = `${stars(60)}<circle cx="700" cy="250" r="150" fill="#e6e6e6"/><circle cx="650" cy="210" r="26" fill="#c9c9c9"/><circle cx="760" cy="300" r="34" fill="#c9c9c9"/><circle cx="720" cy="190" r="14" fill="#c9c9c9"/>
      <g transform="translate(300 330) rotate(-25)"><path d="M0-150 C40-110 46-40 40 40 L-40 40 C-46-40-40-110 0-150Z" fill="#fff"/><circle cy="-60" r="18" fill="#3a7bd5"/><path d="M-40 10 L-80 70 L-40 50Z M40 10 L80 70 L40 50Z" fill="#d71920"/><path d="M-26 44 L0 120 L26 44Z" fill="#ffb400"/></g>`; break;
    case 'royal': sym = `<g transform="translate(510 330)"><path d="M-210 90 L-240-110 L-120 0 L0-150 L120 0 L240-110 L210 90Z" fill="#f6c343" stroke="#b8860b" stroke-width="8"/><rect x="-215" y="90" width="430" height="60" rx="10" fill="#e0aa2a"/>
      ${[-160, -80, 0, 80, 160].map(x => `<circle cx="${x}" cy="120" r="16" fill="${x === 0 ? '#d71920' : '#1d4fb8'}"/>`).join('')}<circle cx="-240" cy="-120" r="20" fill="#fff"/><circle cx="240" cy="-120" r="20" fill="#fff"/><circle cx="0" cy="-165" r="22" fill="#fff"/></g>`; break;
    case 'politics': sym = `<g transform="translate(510 340)"><rect x="-150" y="-230" width="300" height="440" rx="8" fill="#111"/><rect x="-130" y="-210" width="260" height="400" fill="#1b1b1b" stroke="#333" stroke-width="4"/>
      <path d="M-130-210 A130 130 0 0 1 130-210Z" fill="#2a2a2a"/><text x="0" y="-60" text-anchor="middle" font-family="Georgia,serif" font-size="110" fill="#e8e8e8">10</text><circle cx="0" cy="40" r="22" fill="#c9a227"/><rect x="60" y="20" width="40" height="12" rx="6" fill="#c9a227"/><rect x="-330" y="210" width="660" height="40" fill="#555"/></g>`; break;
    case 'sport': case 'leeds': if (sk !== 'football') { sym = sportArt(sk); break; } sym = (key === 'leeds' ? `<g opacity=".9">${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="${i * 130 - 40}" y="470" width="130" height="170" fill="${['#ffffff', '#ffcd00', '#1d428a'][i % 3]}" transform="skewX(-20)"/>`).join('')}</g>` : `${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="${i * 128}" y="0" width="64" height="640" fill="#fff" opacity=".05"/>`).join('')}<path d="M0 500 H1020" stroke="#fff" stroke-width="6" opacity=".5"/><circle cx="510" cy="500" r="120" fill="none" stroke="#fff" stroke-width="6" opacity=".5"/>`)
      + `<g transform="translate(510 270)"><circle r="170" fill="#fff" stroke="#111" stroke-width="6"/><path d="M0-60 L57-18 L35 49 L-35 49 L-57-18Z" fill="#111"/>${[0, 72, 144, 216, 288].map(a => `<g transform="rotate(${a})"><path d="M0-60 L0-120" stroke="#111" stroke-width="6"/><path d="M-40-160 L0-120 L40-160 L22-170 L-22-170Z" fill="#111"/></g>`).join('')}</g>`; break;
    case 'science': sym = `<g transform="translate(510 320)" fill="none" stroke="#7fe3f0" stroke-width="10">${[0, 60, 120].map(a => `<ellipse rx="260" ry="90" transform="rotate(${a})"/>`).join('')}<circle r="34" fill="#ffcd3c" stroke="none"/></g>`; break;
    case 'tech': sym = `<g transform="translate(510 300)"><rect x="-260" y="-200" width="520" height="350" rx="26" fill="#d9d2bf"/><rect x="-220" y="-165" width="440" height="270" rx="14" fill="#0c2a17"/>
      <text x="-195" y="-110" font-family="Courier New,monospace" font-size="38" fill="#43f07a">READY.</text><text x="-195" y="-60" font-family="Courier New,monospace" font-size="38" fill="#43f07a">&gt; ${year || ''}_</text><rect x="-320" y="170" width="640" height="70" rx="14" fill="#bdb49c"/>${Array.from({ length: 14 }, (_, i) => `<rect x="${-300 + i * 43}" y="185" width="34" height="18" rx="4" fill="#8f876f"/>`).join('')}</g>`; break;
    case 'tv': sym = `<g transform="translate(510 330)"><path d="M-60-200 L-160-300 M60-200 L160-300" stroke="#ddd" stroke-width="8"/><rect x="-300" y="-200" width="600" height="420" rx="40" fill="#5b3a1a" stroke="#3a240e" stroke-width="10"/><rect x="-260" y="-160" width="430" height="330" rx="60" fill="#9ab"/>
      ${['#fff', '#ff0', '#0ff', '#0f0', '#f0f', '#f00', '#00f'].map((c, i) => `<rect x="${-260 + i * 61.4}" y="-160" width="61.4" height="220" fill="${c}" opacity=".9"/>`).join('')}<circle cx="230" cy="-80" r="24" fill="#c9a227"/><circle cx="230" cy="0" r="24" fill="#c9a227"/></g>`; break;
    case 'culture': sym = `<g transform="translate(470 330)"><circle r="230" fill="#111"/>${[200, 170, 140, 110].map(r => `<circle r="${r}" fill="none" stroke="#2a2a2a" stroke-width="3"/>`).join('')}<circle r="80" fill="#d71920"/><circle r="10" fill="#fff"/></g>
      <g fill="#fff"><path d="M790 160 v170 a40 32 0 1 1 -14 -26 V190 l90 -20 v130 a40 32 0 1 1 -14 -26 V140Z"/></g>`; break;
    case 'aviation': sym = `${[0, 1, 2].map(i => `<ellipse cx="${200 + i * 320}" cy="${450 + (i % 2) * 60}" rx="140" ry="40" fill="#fff" opacity=".35"/>`).join('')}<g transform="translate(510 280) rotate(-12)"><path d="M-330 0 C-250-24 200-24 330 0 C200 24-250 24-330 0Z" fill="#f4f6fa"/><path d="M-40 0 L-160 190 L-90 190 L90 0Z M-40 0 L-160-190 L-90-190 L90 0Z" fill="#e3e8f0"/><path d="M-300 0 L-340-90 L-290-90 L-240 0Z" fill="#d71920"/></g>`; break;
    case 'money': sym = `<g transform="translate(510 330)">${[0, 1, 2, 3, 4, 5].map(i => `<ellipse cx="-120" cy="${150 - i * 34}" rx="140" ry="40" fill="#d6a531" stroke="#9c7412" stroke-width="5"/>`).join('')}<circle cx="170" cy="0" r="160" fill="#e8bd44" stroke="#9c7412" stroke-width="10"/><text x="170" y="62" text-anchor="middle" font-family="Georgia,serif" font-size="180" font-weight="bold" fill="#9c7412">£</text></g>`; break;
    case 'everyday': sym = `<g transform="translate(510 330)"><path d="M-90-170 h80 v40 c40 20 50 60 50 100 v220 h-180 v-220 c0-40 10-80 50-100Z" fill="#fff" opacity=".95"/><rect x="-90" y="-190" width="80" height="26" rx="6" fill="#c0c0c0"/>
      <rect x="80" y="-40" width="260" height="230" rx="18" fill="#c47a2c"/><path d="M110-40 C130-150 290-150 310-40" stroke="#c47a2c" stroke-width="18" fill="none"/><text x="-50" y="40" text-anchor="middle" font-family="Arial Black,Arial" font-size="40" fill="#1d4fb8">MILK</text></g>`; break;
    case 'world': sym = `<g transform="translate(510 320)"><circle r="220" fill="#2f86c2"/><path d="M-120-150 c60 20 80 60 40 100 c-40 40 20 80 60 60 c50-20 90 40 60 90 c-30 40-120 30-150-20 c-30-50-120-60-100-140 c10-50 50-100 90-90Z M80-180 c50 10 100 60 110 110 c-40-10-90-30-110-110Z" fill="#4caf50"/><circle r="220" fill="none" stroke="#fff" stroke-width="4" opacity=".4"/></g>`; break;
    case 'sad': sym = `<g transform="translate(510 360)"><ellipse cx="0" cy="190" rx="200" ry="30" fill="#000" opacity=".3"/><rect x="-60" y="-80" width="120" height="270" rx="10" fill="#efe6d2"/><path d="M0-90 c-30-40 0-90 0-120 c20 40 40 70 0 120Z" fill="#ffcd3c"/><path d="M0-100 c-12-20 0-46 0-60 c10 20 18 34 0 60Z" fill="#fff6c9"/><circle cy="-110" r="120" fill="#ffcd3c" opacity=".08"/></g>`; break;
    default: sym = `<g>${Array.from({ length: 12 }, (_, i) => `<path d="M${i * 90} 120 l45 70 l45 -70Z" fill="${['#c8102e', '#ffffff', '#1d4fb8'][i % 3]}"/>`).join('')}<path d="M0 120 Q510 170 1020 120" stroke="#fff" stroke-width="3" fill="none"/></g><path d="M0 640 L0 470 Q200 380 420 460 T820 430 T1020 450 V640Z" fill="#2f8f45"/><path d="M0 640 L0 540 Q300 470 600 530 T1020 520 V640Z" fill="#256f36"/>`;
  }
  return `<svg class="illo" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g${key}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c2}"/><stop offset="1" stop-color="${c1}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g${key})"/>
    <text x="${W - 30}" y="${H - 30}" text-anchor="end" font-family="Arial Black,Arial" font-weight="900" font-size="230" fill="#fff" opacity=".08">${year || ''}</text>${sym}</svg>`;
}

function sportArt(k) {
  const pitch = `<path d="M0 520 H1020" stroke="#fff" stroke-width="6" opacity=".4"/>`;
  if (k === 'tennis') return `${pitch}<g transform="translate(510 300)"><circle r="170" fill="#d4e157"/><path d="M-120-120 C-40-40-40 40-120 120 M120-120 C40-40 40 40 120 120" stroke="#fff" stroke-width="12" fill="none"/></g>`;
  if (k === 'cricket') return `${pitch}<g transform="translate(470 330) rotate(-30)"><rect x="-40" y="-250" width="80" height="380" rx="30" fill="#e8c98a" stroke="#a07c3a" stroke-width="6"/><rect x="-14" y="120" width="28" height="140" rx="10" fill="#333"/></g><circle cx="720" cy="420" r="60" fill="#b3121a"/><path d="M670 395 Q720 420 770 395 M670 445 Q720 420 770 445" stroke="#fff" stroke-width="4" fill="none"/>`;
  if (k === 'rugby') return `${pitch}<path d="M260 520 V120 M760 520 V120 M260 330 H760" stroke="#fff" stroke-width="16"/><g transform="translate(510 230) rotate(-25)"><ellipse rx="150" ry="95" fill="#f2e6cf" stroke="#7a5a2a" stroke-width="6"/><path d="M-60 0 H60 M-40-12 V12 M-15-12 V12 M10-12 V12 M35-12 V12" stroke="#7a5a2a" stroke-width="6"/></g>`;
  return `<g transform="translate(510 320)"><path d="M-150-200 H150 C150-40 90 20 30 40 V120 H90 V170 H-90 V120 H-30 V40 C-90 20-150-40-150-200Z" fill="#f6c343" stroke="#b8860b" stroke-width="8"/><path d="M-150-170 C-260-170-240-40-120-20 M150-170 C260-170 240-40 120-20" stroke="#f6c343" stroke-width="22" fill="none"/><rect x="-130" y="170" width="260" height="60" rx="8" fill="#5b3a1a"/></g>`;
}

/* ================= slides ================= */
const CAT_LABEL = { uk: 'UK news', world: 'World news', royal: 'Royal news', politics: 'Politics', sport: 'Sport', leeds: 'Leeds United', science: 'Science', tech: 'Technology', tv: 'Television', culture: 'Culture', aviation: 'Aviation', money: 'Money', everyday: 'Everyday life', space: 'Space' };

function imgOrArt(photo, cat, year, sensitive, words) {
  const fallback = art(cat, year, sensitive, words);
  if (!photo || !photo.src) return { html: fallback, cap: '' };
  const credit = [photo.caption, photo.credit ? 'Photo: ' + photo.credit : '', photo.licence, /wikimedia\.org/.test(photo.src) ? 'Wikimedia Commons' : ''].filter(Boolean).join(' · ');
  return { html: `<div class="bgblur" style="background-image:url('${esc(photo.src)}')"></div><img class="photo" src="${esc(photo.src)}" alt="" data-fallback="1">`, cap: credit, fallback };
}

function storySlide(e) {
  const p = parseDate(e.date), era = eraOf(p.y);
  const isTech = e.tech, isSport = e.cat === 'sport' || e.cat === 'leeds';
  const seg = isTech ? ['Technology', 'through the ages'] : isSport ? ['Sporting', 'flashback'] : e.sensitive ? ['Remembered', CAT_LABEL[e.cat] || 'Archive'] : ['Archive', CAT_LABEL[e.cat] || 'News'];
  const el = elapsed(e.date, e.within), age = ageText(e.date, e.within), note = precisionNote(e.date, e.label);
  const im = imgOrArt(e.photo, e.cat, p.y, e.sensitive, e.headline + ' ' + e.text);
  const ageLine = isTech ? `Dad was ${age.replace('Aged ', '').replace('Not yet 1', 'not yet 1')} when it arrived` : age;
  return {
    id: e.id, era, dur: e.text.length, fallback: im.fallback, img: e.photo?.src,
    html: `<div class="story ${e.sensitive ? 'sensitive' : ''}">
      <div class="kicker"><span class="k1">${esc(seg[0])}</span><span class="k2">${esc(seg[1])}</span><span class="k3">${esc(prettyDate(e.date, e.label))}</span></div>
      <div class="art ${era}">${im.html}<div class="datebadge">${esc(prettyDate(e.date, e.label))}</div>${im.cap ? `<div class="cap">${esc(im.cap)}</div>` : ''}</div>
      <div class="since">
        <div class="row"><div class="lab">Original date</div><div class="val">${esc(prettyDate(e.date, e.label))}${note ? `<br><small>${esc(note)}</small>` : ''}</div></div>
        <div class="row"><div class="lab">Time since</div><div class="val">${esc(el.ymd)}</div></div>
        <div class="row"><div class="lab">Days since</div><div class="val">${esc(el.days)} <small>days</small></div></div>
        <div class="row age"><div class="lab">Dad's age at the time</div><div class="val">${esc(ageLine)}</div></div>
      </div>
      <div class="lower"><div class="tag">${p.y}</div><div class="txt"><h1 class="typed">${esc(e.headline)}</h1><p>${esc(e.text)}</p></div></div>
    </div>`
  };
}

function familySlide(f) {
  const p = parseDate(f.date), t = ukParts();
  const isToday60 = f.date.endsWith('12-31') && f.who === 'Dad' && p.y > birth().y;
  const el = elapsed(f.date);
  let facts = [];
  if (el.future) { const days = dayNum(p.y, p.m, p.d) - dayNum(t.y, t.m, t.d); facts = [`<div>Coming up in <b>${fmt(days)}</b> day${days === 1 ? '' : 's'}</div>`]; }
  else if (!isToday60) facts = [`<div><b>${esc(el.ymd)}</b> ago</div>`, `<div><b>${esc(el.days)}</b> days</div>`, `<div>Dad: <b>${esc(ageText(f.date).replace('Aged ', 'aged '))}</b></div>`];
  else facts = [`<div>Dad: <b>${esc(ageText(f.date).replace('Aged ', 'aged '))}</b></div>`, `<div>Born <b>${fmt(dayNum(p.y, p.m, p.d) - dayNum(birth().y, birth().m, birth().d))}</b> days earlier</div>`];
  const portrait = f.photo?.src ? `<img src="${esc(f.photo.src)}" alt="" data-fallback="1">` : art('royal', p.y);
  return {
    id: 'fam-' + f.date, era: eraOf(p.y), breaking: true, dur: 120, img: f.photo?.src, fallback: art('royal', p.y),
    html: `<div class="family"><div><div class="kicker"><span class="k1">Breaking</span><span class="k2">Family news</span><span class="k3">${esc(f.who || '')}</span></div>
      <div class="date" style="margin-top:28px">${esc(prettyDate(f.date))}</div><h1>${esc(f.headline)}</h1><p>${esc(f.text)}</p><div class="facts">${facts.join('')}</div></div>
      <div class="portrait">${portrait}</div></div>`
  };
}

function albumSlide(ph) {
  return { id: 'alb-' + ph.src, era: 'e10', dur: 60, img: ph.src, fallback: art('culture', ph.year),
    html: `<div class="family"><div><div class="kicker"><span class="k1">From the</span><span class="k2">family album</span>${ph.year ? `<span class="k3">${esc(ph.year)}</span>` : ''}</div>
      <h1 style="margin-top:40px">${esc(ph.caption || 'Family archive')}</h1></div><div class="portrait"><img src="${esc(ph.src)}" alt="" data-fallback="1"></div></div>` };
}

function countMembers(list, key, now) { const n = dayNum(now.y, now.m, now.d); return list.filter(x => { const p = parseDate(x[key]); return dayNum(p.y, p.m, p.d) <= n; }); }
function statsSlide() {
  return { id: 'stats', era: 'e10', dur: 160, live: renderStats, html: `<div><div class="kicker"><span class="k1">Birthday</span><span class="k2">statistics</span><span class="k3">live</span></div><div class="stats" id="statsGrid"></div>
    <div class="src" id="statsNote"></div></div>` };
}
function renderStats() {
  const g = $('#statsGrid'); if (!g) return;
  const b = birth(), [hh, mm] = (CFG.birth.time || '00:00').split(':').map(Number);
  // birth instant in UK time (Dec = GMT, so UTC offset 0)
  const born = Date.UTC(b.y, b.m - 1, b.d, hh, mm);
  const now = NOW(), ms = now - born, t = ukParts();
  const e = ymd(b, { y: t.y, m: t.m, d: t.d });
  const months = e.y * 12 + e.m;
  const L = D.lifetime || {};
  const today = { y: t.y, m: t.m, d: t.d };
  const pms = countMembers(L.primeMinisters || [], 'from', today), pmPeople = new Set(pms.map(p => p.name)).size;
  const wcs = countMembers(L.worldCups || [], 'final', today), ol = countMembers(L.olympics || [], 'opened', today);
  const s = (n, l, x, gold) => `<div class="stat ${gold ? 'gold' : ''}"><div class="n">${n}</div><div class="l">${l}</div>${x ? `<div class="x">${x}</div>` : ''}</div>`;
  g.innerHTML = [
    s(fmt(e.y), 'Years alive', '', true), s(fmt(months), 'Months alive'), s(fmt(Math.floor(ms / 6048e5)), 'Weeks alive'), s(fmt(Math.floor(ms / 864e5)), 'Days alive'),
    s(fmt(Math.floor(ms / 36e5)), 'Hours alive'), s(fmt(Math.floor(ms / 6e4)), 'Minutes alive'), s(fmt(Math.floor(ms / 1e3)), 'Seconds alive'), s(fmt(e.y), 'Birthdays celebrated', '', true),
    s((L.monarchs || []).length, 'British monarchs', (L.monarchs || []).map(m => m.name).join(' · ')),
    s(pmPeople, 'Prime Ministers', pms.length !== pmPeople ? `${pms.length} premierships – Harold Wilson served twice` : ''),
    s(wcs.length, 'FIFA World Cups', `${wcs[0]?.year}–${wcs[wcs.length - 1]?.year}`),
    s(ol.length, 'Olympic Games', `${ol.filter(o => o.season === 'Summer').length} Summer · ${ol.filter(o => o.season === 'Winter').length} Winter`)
  ].join('');
  $('#statsNote').textContent = CFG.birth.timeKnown ? '' : `Time of birth not recorded: counted from ${CFG.birth.time} on ${prettyDate(CFG.birth.date)}`;
}

function bigBirthdaySlide() {
  const b = birth(), t = ukParts();
  const sixty = { y: b.y + 60, m: b.m, d: b.d };
  const target = Date.UTC(sixty.y, sixty.m - 1, sixty.d, 0, 0); // midnight UK (GMT in December)
  const before = NOW() < target;
  const onDay = t.y === sixty.y && t.m === sixty.m && t.d === sixty.d;
  if (before) return { id: 'cd60', era: 'e10', dur: 120, live: () => tickCountdown(target, 'cd'), html: `<div class="celebrate"><div class="kicker"><span class="k1">Countdown</span><span class="k2">to 60</span></div>
    <h1 style="margin-top:40px">Dad turns 60 in…</h1><div class="countdown" id="cd"></div><p style="margin-top:36px">Midnight, ${prettyDate(`${sixty.y}-12-31`)}</p></div>` };
  const nyTarget = Date.UTC(sixty.y + 1, 0, 1, 0, 0);
  if (onDay && t.h >= 18 && NOW() < nyTarget) return { id: 'ny', era: 'e10', dur: 120, live: () => tickCountdown(nyTarget, 'cd'), html: `<div class="celebrate"><div class="kicker"><span class="k1">Countdown</span><span class="k2">to ${sixty.y + 1}</span></div>
    <h1 style="margin-top:40px">Happy 60th, Dad! And next…</h1><div class="countdown" id="cd"></div><p style="margin-top:36px">Midnight: ${sixty.y + 1} begins</p></div>`, confetti: true };
  return { id: 'happy60', era: 'e10', dur: 120, confetti: true, html: `<div class="celebrate"><div class="num">60</div><h1>Happy birthday, Dad</h1><p>Six decades of history. One legend. From all the family.</p></div>` };
}
let cdTimer;
function tickCountdown(target, id) {
  clearInterval(cdTimer);
  const go = () => { const el = document.getElementById(id); if (!el) return clearInterval(cdTimer); let s = Math.max(0, Math.floor((target - NOW()) / 1000));
    const d = Math.floor(s / 86400); s -= d * 86400; const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.floor(s / 60); s -= m * 60;
    el.innerHTML = [[d, 'DAYS'], [h, 'HOURS'], [m, 'MINUTES'], [s, 'SECONDS']].map(([n, l]) => `<div><b>${String(n).padStart(2, '0')}</b><span>${l}</span></div>`).join(''); };
  go(); cdTimer = setInterval(go, 250);
}

function onThisDaySlides() {
  return (D.onthisday?.panels || []).map((p, i) => ({ id: 'otd' + i, era: 'e60', dur: 120, html: `<div class="${p.sensitive ? 'sensitive' : ''}"><div class="kicker"><span class="k1">On this day</span><span class="k2">31 December 1966</span><span class="k3">${esc(p.title)}</span></div>
    ${p.big ? `<div class="headline-xl">${esc(p.big)}</div><div class="sub-xl"><b>${esc(p.sub || '')}</b></div><div class="sub-xl">${esc(p.text || '')}</div>` : ''}
    ${p.rows ? `<div class="rows">${p.rows.map(r => `<div class="r"><b>${esc(r[0])}</b><span>${esc(r[1])}</span></div>`).join('')}</div>` : ''}
    ${p.source ? `<div class="src">Source: ${esc(p.source)}</div>` : ''}</div>` }));
}

function thenNowSlides() {
  const T = D.thenandnow || {};
  return [...(T.prices || []), ...(T.comparisons || [])].map((x, i) => {
    const textual = (x.then + x.now).length > 24;
    return { id: 'tvn' + i, era: 'e70', dur: 90, html: `<div><div class="kicker"><span class="k1">Then</span><span class="k2">versus now</span><span class="k3">${esc(x.item)}</span></div>
      <div class="headline-xl" style="font-size:80px">${esc(x.item)}</div>
      <div class="tvn"><div class="side then"><div class="yr">Then · 1960s</div><div class="big ${textual ? 'textual' : ''}">${esc(x.then)}</div><div class="note">${esc(x.thenNote || '')}</div></div><div class="vs">VS</div>
      <div class="side now"><div class="yr">Now</div><div class="big ${textual ? 'textual' : ''}">${esc(x.now)}</div><div class="note">${esc(x.nowNote || '')}</div></div></div>
      ${x.sources?.length ? `<div class="src">Sources: ${esc(x.sources.join(' · '))}</div>` : ''}</div>` };
  });
}

function entSlides() {
  const E = D.entertainment || {}; const out = [];
  const li = (x, title) => { const exact = /^\d{4}(-\d\d)?(-\d\d)?$/.test(x.date); const yr = exact ? x.date.slice(0, 4) : x.date;
    const at = exact ? ageText(x.date) : ''; const age = !exact || /Not born|-/.test(at) ? '' : at === 'Not yet 1' ? 'Dad: baby' : at.replace('Aged ', 'Dad: ');
    return `<div class="li"><div class="y">${esc(yr)}</div><div class="t">${esc(title)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</div><div class="a">${esc(age)}</div></div>`; };
  if (E.numberOnes) out.push({ id: 'ent-no1', era: 'e80', dur: 140, html: `<div><div class="kicker"><span class="k1">Entertainment</span><span class="k2">flashback</span><span class="k3">Number one on the day Dad was born</span></div>
    <div class="grid" style="grid-template-columns:1fr;max-width:1100px">${E.numberOnes.map(n => `<div class="card"><div class="meta">${esc(n.who)} · ${esc(prettyDate(n.date))}</div><h3>${esc(n.song)}</h3><p><b>${esc(n.artist)}</b></p><p>${esc(n.note || '')}</p></div>`).join('')}</div>
    <div class="sub-xl" style="margin-top:34px;color:var(--gold)">${esc(E.numberOnesNote || '')}</div><div class="src">Source: Official Charts Company</div></div>` });
  if (E.films) out.push({ id: 'ent-films', era: 'e80', dur: 140, html: `<div><div class="kicker"><span class="k1">Entertainment</span><span class="k2">flashback</span><span class="k3">Big films of Dad's lifetime</span></div><div class="list">${E.films.map(f => li(f, f.title)).join('')}</div></div>` });
  if (E.tvPremieres) { const half = Math.ceil(E.tvPremieres.length / 2); [E.tvPremieres.slice(0, half), E.tvPremieres.slice(half)].forEach((part, i) =>
    out.push({ id: 'ent-tv' + i, era: 'e70', dur: 140, html: `<div><div class="kicker"><span class="k1">Entertainment</span><span class="k2">flashback</span><span class="k3">Iconic British TV premieres</span></div><div class="list">${part.map(f => li(f, f.title)).join('')}</div></div>` })); }
  if (E.christmasTv) out.push({ id: 'ent-xmas', era: 'e80', dur: 140, html: `<div><div class="kicker"><span class="k1">Entertainment</span><span class="k2">flashback</span><span class="k3">Christmas telly to remember</span></div><div class="list" style="columns:1">${E.christmasTv.map(f => li(f, f.title)).join('')}</div></div>` });
  if (E.born1966) out.push({ id: 'ent-born', era: 'e60', dur: 140, html: `<div><div class="kicker"><span class="k1">Entertainment</span><span class="k2">flashback</span><span class="k3">Also born in 1966</span></div>
    <div class="grid" style="grid-template-columns:repeat(4,1fr);gap:16px">${E.born1966.map(c => `<div class="card" style="padding:14px 20px"><div class="meta">${esc(prettyDate(c.date).replace(' 1966', ''))}</div><h3>${esc(c.name)}</h3></div>`).join('')}</div>
    <div class="sub-xl" style="margin-top:26px;color:var(--gold)">${esc(E.born1966Note || '')}</div></div>` });
  if (E.toys) out.push({ id: 'ent-toys', era: 'e80', dur: 140, html: `<div><div class="kicker"><span class="k1">Entertainment</span><span class="k2">flashback</span><span class="k3">Toys and games through the decades</span></div><div class="list">${E.toys.map(f => li(f, f.title)).join('')}</div></div>` });
  return out;
}

/* ================= playlist ================= */
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
let pool = [], specials = [], specialIdx = 0, sinceSpecial = 0, history = [], histPos = -1;

let lastDate = '';   // date of the last dated story shown, so a data refresh carries on from the same point
function buildPool() {
  // Archive stories and family milestones run in date order (1966 → 2026); features are dropped in between.
  const events = (D.events?.events || []).filter(e => parseDate(e.date).y >= birth().y);
  const timeline = [...events.map(e => ({ date: e.date, m: () => storySlide(e) })),
                    ...(D.family?.milestones || []).map(f => ({ date: f.date + '~', m: () => familySlide(f) }))]
    .sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  const features = shuffle([...onThisDaySlides(), ...thenNowSlides(), ...entSlides(), ...((D.family?.photos || []).filter(p => p.src).map(albumSlide))].map(s => ({ m: () => s })));
  const every = Math.max(2, Math.round(timeline.length / Math.max(1, features.length)));
  pool = [];
  timeline.forEach((t, i) => { pool.push(t); if ((i + 1) % every === 0 && features.length) pool.push(features.shift()); });
  pool.push(...features);
  if (lastDate) { const k = pool.findIndex(x => x.date && x.date > lastDate); if (k > 0) pool = pool.slice(k); }
}
function buildSpecials() {
  const fam = (D.family?.milestones || []);
  specials = [() => bigBirthdaySlide(), () => statsSlide()];  // family milestones now sit in the timeline at their dates
  // put Dad's 60th story and the countdown first on the big day
  specialIdx = 0;
}
function nextSlideMaker() {
  const every = CFG.rotation.specialEvery || 5;
  if (sinceSpecial >= every || !pool.length) {
    sinceSpecial = 0;
    const m = specials[specialIdx % specials.length]; specialIdx++;
    if (!pool.length) buildPool();
    return m;
  }
  sinceSpecial++;
  const item = pool.shift();
  if (item.date) lastDate = item.date;
  if (!pool.length) lastDate = '';
  return item.m;
}

/* ================= rendering ================= */
let takeover = false;
let timer = null, paused = false, current = null, slideStart = 0, remaining = 0;
const screen = $('#screen'), stage = $('#stage');

function preload(slide) { if (slide?.img) { const i = new Image(); i.src = slide.img; } }
function durationFor(s) {
  const { minSeconds = 15, maxSeconds = 25 } = CFG.rotation;
  const base = s.dur || 100;
  return Math.max(minSeconds, Math.min(maxSeconds, minSeconds + base / 25)) * 1000;
}
function show(slide, dir = 1) {
  current = slide;
  const old = screen.querySelector('.slide');
  if (old) { old.classList.remove('enter'); old.classList.add('leave'); setTimeout(() => old.remove(), 600); }
  const go = () => {
    if (takeover) return;
    const el = document.createElement('div');
    el.className = 'slide enter';
    try { el.innerHTML = slide.html + (slide.breaking ? '' : '<div class="wipe"></div>'); }
    catch (e) { el.innerHTML = ''; }
    el.querySelectorAll('img[data-fallback]').forEach(img => img.addEventListener('error', () => { img.parentElement?.querySelector('.bgblur')?.remove(); img.parentElement?.querySelector('.cap')?.remove(); const w = document.createElement('div'); w.innerHTML = slide.fallback || art('uk'); img.replaceWith(w.firstElementChild); }, { once: true }));
    screen.appendChild(el);
    // occasional full-screen decade look
    stage.classList.remove('t60', 't70', 't80', 't90', 't00');
    if (slide.era && slide.era !== 'e10' && Math.random() < (CFG.eraTakeoverChance ?? .4)) stage.classList.add('t' + slide.era.slice(1));
    if (slide.live) slide.live();
    if (slide.confetti) confetti(el);
  };
  if (slide.breaking) { const b = $('#breaking'); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); setTimeout(go, 1700); setTimeout(() => b.classList.remove('on'), 2700); }
  else setTimeout(go, old ? 250 : 0);
  schedule(durationFor(slide) + (slide.breaking ? 1500 : 0));
}
function schedule(ms) { clearTimeout(timer); remaining = ms; slideStart = NOW(); if (!paused) timer = setTimeout(next, ms); }
function next() {
  if (takeover) return;
  try {
    if (histPos < history.length - 1) { histPos++; show(history[histPos]); return; }
    const s = nextSlideMaker()();
    history.push(s); if (history.length > 60) history.shift(); histPos = history.length - 1;
    show(s);
    // preload the one after
    try { if (pool[0]) preload(pool[0].m()); } catch (e) {}
  } catch (err) { console.error(err); timer = setTimeout(next, 2000); }
}
function prev() { if (histPos > 0) { histPos--; show(history[histPos], -1); } }
function togglePause(force) {
  paused = force ?? !paused;
  $('#paused').classList.toggle('on', paused); $('#btnPause').innerHTML = paused ? '&#9654;' : '&#10073;&#10073;';
  if (paused) { clearTimeout(timer); remaining = Math.max(1000, remaining - (NOW() - slideStart)); }
  else { slideStart = NOW(); timer = setTimeout(next, remaining); }
}
function fullscreen() { const d = document; if (!d.fullscreenElement) (d.documentElement.requestFullscreen || d.documentElement.webkitRequestFullscreen)?.call(d.documentElement); else d.exitFullscreen?.(); }

/* confetti for the big day */
function confetti(host) {
  const c = document.createElement('canvas'); c.className = 'confetti'; c.width = 1920; c.height = 968; host.appendChild(c);
  const x = c.getContext('2d'); const bits = Array.from({ length: 180 }, () => ({ x: Math.random() * 1920, y: -Math.random() * 900, v: 2 + Math.random() * 4, r: Math.random() * 6, s: 6 + Math.random() * 10, c: ['#d71920', '#ffcd3c', '#fff', '#3a7bd5'][Math.floor(Math.random() * 4)] }));
  const t0 = NOW();
  (function f() { if (!c.isConnected || NOW() - t0 > 30000) return; x.clearRect(0, 0, 1920, 968);
    bits.forEach(b => { b.y += b.v; b.x += Math.sin((b.y + b.r * 50) / 60); if (b.y > 980) b.y = -20; x.save(); x.translate(b.x, b.y); x.rotate(b.y / 40 + b.r); x.fillStyle = b.c; x.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); x.restore(); });
    requestAnimationFrame(f); })();
}

/* ================= clock + live badge ================= */
function clock() {
  const now = new Date(NOW());
  $('#clockTime').textContent = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now);
  $('#clockDate').textContent = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now);
  if (CFG) { const t = ukParts(now), b = birth(); const isBday = t.m === b.m && t.d === b.d;
    $('#liveText').textContent = isBday ? `LIVE · DAD TURNS ${t.y - b.y} TODAY` : 'LIVE'; }
}

/* ================= ticker ================= */
function tickerItems() {
  const T = D.ticker || {}, t = ukParts(), b = birth();
  const born = Date.UTC(b.y, b.m - 1, b.d);
  const items = [...(T.humour || [])];
  const facts = [...(T.facts || [])];
  facts.push(`Dad has been alive for ${fmt(Math.floor((NOW() - born) / 864e5))} days.`);
  facts.push(`That's roughly ${fmt(Math.floor((NOW() - born) / 36e5))} hours of being brilliant.`);
  const evs = (D.events?.events || []);
  const otd = evs.filter(e => { const p = parseDate(e.date); return p.prec === 'day' && p.m === t.m && p.d === t.d; });
  otd.forEach(e => facts.push(`On this day in ${e.date.slice(0, 4)}: ${e.headline}.`));
  shuffle(evs.filter(e => !e.sensitive)).slice(0, 6).forEach(e => { const p = parseDate(e.date); facts.push(`${t.y - p.y} years ago: ${e.headline}.`); });
  // interleave humour and facts
  const out = []; shuffle(items); shuffle(facts);
  while (items.length || facts.length) { if (items.length) out.push(items.shift()); if (facts.length) out.push(facts.shift()); if (facts.length) out.push(facts.shift()); }
  return out;
}
function runTicker() {
  const track = $('#tkTrack'); track.innerHTML = tickerItems().map(s => `<span>${esc(s)}</span>`).join('');
  const win = track.parentElement.clientWidth || 1600, w = track.scrollWidth;
  const speed = 140; // px per second (in stage pixels)
  const dur = (w + win) / speed;
  track.animate([{ transform: `translateX(${win}px)` }, { transform: `translateX(${-w}px)` }], { duration: dur * 1000, easing: 'linear' }).onfinish = runTicker;
  const labels = ['NEWS 60', 'BREAKING', 'LATEST', 'NEWS 60'];
  $('#tkLabel').textContent = labels[Math.floor(Math.random() * labels.length)];
}

/* ================= controls ================= */
let idleT;
function wake() { $('#controls').classList.add('show'); document.body.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => { $('#controls').classList.remove('show'); document.body.classList.add('idle'); }, 3000); }
document.addEventListener('click', () => { if (takeover) NYE.soundOn(); });
document.addEventListener('mousemove', wake); document.addEventListener('touchstart', wake, { passive: true });
document.addEventListener('keydown', e => {
  if (takeover) { NYE.soundOn(); if (e.key === 'f' || e.key === 'F') fullscreen(); e.preventDefault(); return; }
  const k = e.key;
  if (k === ' ' || k === 'k' || k === 'K' || k === 'Enter' || k === 'MediaPlayPause') { e.preventDefault(); togglePause(); }
  else if (k === 'ArrowRight' || k === 'n' || k === 'N' || k === 'MediaTrackNext') { e.preventDefault(); clearTimeout(timer); next(); }
  else if (k === 'ArrowLeft' || k === 'p' || k === 'P' || k === 'MediaTrackPrevious') { e.preventDefault(); clearTimeout(timer); prev(); }
  else if (k === 'f' || k === 'F') fullscreen();
  else return;
  wake();
});
$('#controls').addEventListener('click', e => { const a = e.target.closest('button')?.dataset.act; if (!a) return;
  if (a === 'pause') togglePause(); else if (a === 'next') { clearTimeout(timer); next(); } else if (a === 'prev') { clearTimeout(timer); prev(); } else if (a === 'full') fullscreen(); wake(); });
document.body.classList.add('idle');

/* ================= scaling ================= */
function fit() { const s = Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transformOrigin = 'center center'; stage.style.transform = `translate(-50%,-50%) scale(${s})`; }
addEventListener('resize', fit); fit();


/* ================= New Year's Eve takeover =================
   23:45 full-screen countdown (no rotation) · 23:55 BBC News live (official YouTube stream) with countdown overlay
   · midnight Happy New Year · 00:30 back to normal. Times come from config.json "newYear". */
const NYE = (() => {
  let mode = 'normal', player = null, ytReady = null, newsOk = false, soundTried = false, cdIv = null, happyShown = false;
  const C = () => Object.assign({ date: '2026-12-31', countdownFrom: '23:45', newsFrom: '23:55', resumeAt: '00:30', youtubeChannel: 'UC16niRr50-MSBwiO3YDb3RA', youtubeVideo: '' }, CFG.newYear || {});
  const at = hm => { const [y, mo, d] = C().date.split('-').map(Number), [h, m] = hm.split(':').map(Number); return Date.UTC(y, mo - 1, d, h, m); }; // UK = GMT in December
  const midnight = () => { const [y, mo, d] = C().date.split('-').map(Number); return Date.UTC(y, mo - 1, d + 1); };
  const resume = () => { const [h, m] = C().resumeAt.split(':').map(Number); return midnight() + (h * 60 + m) * 60000; };
  const yearNext = () => Number(C().date.slice(0, 4)) + 1;
  const pad = n => String(n).padStart(2, '0');

  function countdownScreen() {
    clearTimeout(timer); screen.innerHTML = '';
    const el = document.createElement('div'); el.className = 'slide enter nye-full';
    el.innerHTML = `<div class="celebrate"><div class="kicker"><span class="k1">Live</span><span class="k2">Countdown to ${yearNext()}</span></div>
      <div class="nye-big" id="nyeBig">--:--</div><p class="nye-sub">Happy 60th birthday, Dad · and a happy new year from Callery News 60</p></div>`;
    screen.appendChild(el);
    stage.classList.remove('t60', 't70', 't80', 't90', 't00');
  }
  function overlay() {
    if ($('#nyeOverlay')) return;
    const o = document.createElement('div'); o.id = 'nyeOverlay';
    o.innerHTML = `<div class="nye-box"><div class="nye-lab">Countdown to ${yearNext()}</div><div class="nye-num" id="nyeNum">--:--</div></div><div class="nye-ten" id="nyeTen"></div><div class="nye-sound" id="nyeSound">Press any key or click for sound</div>`;
    stage.appendChild(o);
  }
  function tick() {
    const left = Math.max(0, Math.ceil((midnight() - NOW()) / 1000));
    const txt = `${pad(Math.floor(left / 60))}:${pad(left % 60)}`;
    const big = $('#nyeBig'); if (big) big.textContent = txt;
    const num = $('#nyeNum'); if (num) num.textContent = txt;
    const ten = $('#nyeTen'); if (ten) { ten.textContent = left > 0 && left <= 10 ? left : ''; ten.classList.toggle('on', left > 0 && left <= 10); }
  }
  function loadYT() {
    if (ytReady) return ytReady;
    ytReady = new Promise((res, rej) => {
      window.onYouTubeIframeAPIReady = () => res();
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => rej(new Error('YouTube blocked')); document.head.appendChild(s);
      setTimeout(() => rej(new Error('YouTube timeout')), 20000);
    });
    return ytReady;
  }
  async function prepareNews() {
    if (player) return;
    player = 'loading';
    const layer = document.createElement('div'); layer.id = 'newsLayer'; layer.innerHTML = '<div id="newsPlayer"></div>'; stage.insertBefore(layer, stage.querySelector('.topbar'));
    try {
      await loadYT();
      const v = C().youtubeVideo;
      player = new YT.Player('newsPlayer', {
        width: 1920, height: 1080, videoId: v || 'live_stream',
        playerVars: Object.assign({ origin: location.origin, autoplay: 1, mute: 1, controls: 0, rel: 0, playsinline: 1, modestbranding: 1, iv_load_policy: 3, disablekb: 1, fs: 0 }, v ? {} : { channel: C().youtubeChannel }),
        events: {
          onReady: e => { e.target.mute(); e.target.playVideo(); },
          onStateChange: e => { if (e.data === YT.PlayerState.PLAYING) { newsOk = true; if (mode === 'news' || mode === 'happy') reveal(); } },
          onError: () => fail('player error')
        }
      });
    } catch (e) { fail(e.message); }
  }
  function reveal() {
    const l = $('#newsLayer'); if (!l || !newsOk) return;
    l.classList.add('on'); stage.classList.add('news-on'); overlay(); soundOn();
  }
  function fail(why) { console.warn('BBC News stream unavailable:', why); newsOk = false; $('#newsLayer')?.remove(); stage.classList.remove('news-on'); player = 'failed'; }
  function soundOn() {
    if (!player || typeof player.unMute !== 'function') return;
    try { player.unMute(); player.setVolume(100); } catch (e) {}
    setTimeout(() => { const muted = (() => { try { return player.isMuted(); } catch (e) { return false; } })(); $('#nyeSound')?.classList.toggle('on', muted && newsOk); }, 800);
  }
  function happy() {
    if (happyShown) return; happyShown = true;
    const b = document.createElement('div'); b.id = 'nyeHappy';
    b.innerHTML = `<div class="hny-small">Happy New Year</div><div class="hny-year">${yearNext()}</div><div class="hny-sub">Happy 60th, Dad · from all the family</div>`;
    stage.appendChild(b); confetti(b);
    $('#nyeOverlay')?.remove();
    setTimeout(() => b.classList.add('small'), 60000);
  }
  function teardown() {
    try { if (player && player.destroy) player.destroy(); } catch (e) {}
    player = null; newsOk = false;
    ['#newsLayer', '#nyeOverlay', '#nyeHappy'].forEach(q => $(q)?.remove()); stage.classList.remove('news-on');
    takeover = false; screen.innerHTML = ''; next();
  }
  function control() {
    const t = NOW(), mid = midnight();
    const want = t >= at(C().countdownFrom) && t < at(C().newsFrom) ? 'count' : t >= at(C().newsFrom) && t < mid ? 'news' : t >= mid && t < resume() ? 'happy' : 'normal';
    if (t >= at(C().newsFrom) - 60000 && t < resume() && !player) prepareNews();   // start buffering a minute early
    if (want !== mode) {
      const was = mode; mode = want;
      if (want === 'normal') { if (was !== 'normal') teardown(); }
      else {
        takeover = true; togglePause(false); $('#controls').classList.remove('show');
        if (was === 'normal') countdownScreen();
        if (want === 'news') { if (newsOk) reveal(); else overlay(); }
        if (want === 'happy') { if (!newsOk) { screen.innerHTML = ''; } happy(); }
      }
    }
    if (mode === 'news' && !newsOk && player && player !== 'loading' && player !== 'failed' && t - at(C().newsFrom) > 25000) fail('not playing after 25s');
    if (mode === 'news' && !newsOk && player === 'failed') $('#nyeOverlay')?.remove(); // full-screen countdown carries on
    tick();
  }
  return { start() { setInterval(control, 250); control(); }, soundOn };
})();

/* ================= data loading (with offline resilience) ================= */
const FILES = ['config', 'events', 'family', 'lifetime', 'onthisday', 'thenandnow', 'entertainment', 'ticker'];
async function load(fresh) {
  const got = await Promise.all(FILES.map(f => fetch(`data/${f}.json`, { cache: fresh ? 'no-store' : 'default' }).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.text(); })));
  const sig = got.map(s => s.length + ':' + s.slice(-40)).join('|');
  const obj = {}; FILES.forEach((f, i) => obj[f] = JSON.parse(got[i]));
  return { obj, sig };
}
function standby(msg) { screen.innerHTML = `<div class="standby"><div>PLEASE STAND BY<small>${esc(msg)}</small></div></div>`; }
async function start() {
  standby('Warming up the studio…');
  let res;
  for (let tries = 0; !res; tries++) {
    try { res = await load(false); }
    catch (e) { standby('Waiting for the connection – trying again shortly'); await new Promise(r => setTimeout(r, Math.min(30000, 3000 * (tries + 1)))); }
  }
  D = res.obj; dataSig = res.sig; CFG = D.config;
  buildPool(); buildSpecials();
  screen.innerHTML = '';
  clock(); setInterval(clock, 1000);
  runTicker();
  // start with the big story: countdown before the day, celebration on it
  // ?preview=<slide id prefix> shows one screen first (for checking layouts)
  const pv = new URLSearchParams(location.search).get('preview');
  let first = specials[0](); specialIdx = 1;
  if (pv) { const all = [...specials.map(m => m()), ...pool.map(x => x.m())]; first = all.find(s => s.id.startsWith(pv)) || first; } history.push(first); histPos = 0; show(first);
  // look for edits to the JSON files every few minutes; apply them without interrupting the current story
  setInterval(async () => { try { const r = await load(true); if (r.sig !== dataSig) { D = r.obj; dataSig = r.sig; CFG = D.config; buildPool(); buildSpecials(); } } catch (e) { /* offline: keep going with what we have */ } },
    (CFG.checkForUpdatesMinutes || 10) * 60000);
  NYE.start();
  // stats slide counts every second while visible
  setInterval(() => { if (current?.id === 'stats') renderStats(); }, 1000);
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
start();
})();
