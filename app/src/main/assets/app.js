'use strict';
const $ = s => document.querySelector(s), N = window.Native || {
  load: () => localStorage.p27 || '', save: s => { localStorage.p27 = s; return true }, version: () => 'web', bars() { }, exportFile() { }, importFile() { }, checkUpdate() { }, downloadUpdate() { }
};
const YEAR = 2027, AREAS = { work: 'الشغل والتعلم', quran: 'القرآن والعبادات', money: 'الفلوس والادخار', life: 'الصحة والحياة' };
const MON = 'يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر'.split(' ');
const DAY = 'الأحد الاثنين الثلاثاء الأربعاء الخميس الجمعة السبت'.split(' '), DSH = 'أحد اثنين ثلاثاء أربعاء خميس جمعة سبت'.split(' ');
const HM = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
const MOOD = [['رايق', '#7ccf9b'], ['كويس', '#a9d67c'], ['عادي', '#f4d35e'], ['تعبان', '#f2a65a'], ['صعب', '#e07a8b']];
const FIXED = { '01-01': 'أول يوم في السنة', '01-07': 'عيد الميلاد المجيد', '01-25': 'عيد الشرطة وثورة 25 يناير', '04-25': 'عيد تحرير سيناء', '05-01': 'عيد العمال', '05-03': 'شم النسيم', '06-30': 'ثورة 30 يونيو', '07-23': 'ثورة 23 يوليو', '10-06': 'عيد القوات المسلحة' };

/* ---------- small tools ---------- */
const ar = v => String(v).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const num = s => { const v = parseFloat(String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫', '.').replace(/[,٬\s]/g, '')); return isFinite(v) && v >= 0 ? v : 0 };
const fmt = v => ar((Math.round(v * 100) / 100).toLocaleString('en-US').replace(/,/g, '٬').replace('.', '٫'));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const p2 = v => String(v).padStart(2, '0'), key = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dt = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12) };
const plus = (k, n) => { const d = dt(k); d.setDate(d.getDate() + n); return key(d) }, diff = (a, b) => Math.round((dt(a) - dt(b)) / 864e5);
const wk = k => plus(k, -((dt(k).getDay() + 1) % 7)); // weeks start on Saturday
const today = () => key(new Date());
const cnt = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n <= 10 && n > 0 ? `${ar(n)} ${few}` : `${ar(n)} ${many}`;

/* ---------- data ---------- */
const fresh = () => ({ v: 1, goals: [], tasks: {}, weeks: {}, months: {}, days: {}, habits: [], log: {}, occ: [], set: {} });
function migrate(d) { const s = Object.assign(fresh(), d); s.set = Object.assign({ motion: true, look: 'auto', ram: '2027-02-08', fitr: '2027-03-09', adha: '2027-05-16' }, s.set); return s }
let S; try { S = migrate(JSON.parse(N.load() || '{}')) } catch (e) { S = migrate({}) }
const save = () => { if (!N.save(JSON.stringify(S))) toast('ما اتحفظش. مساحة الموبايل ممكن تكون مليانة.') };
const U = { tab: 'day', day: today(), week: wk(today()), mon: today().slice(0, 7), now: today() };

/* ---------- calendar ---------- */
const hf = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric' });
function hijri(k) {
  const s = S.set, a = diff(k, s.ram), b = diff(k, s.fitr), c = diff(k, s.adha);
  if (a >= 0 && b < 0) return [a + 1, 8]; if (b >= 0 && b < 28) return [b + 1, 9]; if (c >= -9 && c < 19) return [c + 10, 11];
  const p = hf.formatToParts(dt(k)), g = t => +p.find(x => x.type === t).value; return [g('day'), g('month') - 1];
}
const htx = k => { const [d, m] = hijri(k); return `${ar(d)} ${HM[m]}` };
function events(k) {
  const o = [], s = S.set, md = k.slice(5), [hd, hm] = hijri(k), y = +k.slice(0, 4);
  S.occ.forEach(x => x.md === md && o.push({ n: x.n, t: 'mine' }));
  const f = diff(k, s.fitr), a = diff(k, s.adha);
  if (f >= 0 && f < 3) o.push({ n: f ? `${['', 'تاني', 'تالت'][f]} يوم العيد` : 'عيد الفطر', t: 'fitr' });
  if (a >= 0 && a < 4) o.push({ n: a ? `${['', 'تاني', 'تالت', 'رابع'][a]} أيام العيد` : 'عيد الأضحى', t: 'adha' });
  if (a === -1) o.push({ n: 'وقفة عرفات', t: 'fest' });
  if (k === s.ram) o.push({ n: 'أول رمضان', t: 'ramadan' });
  const h = { '1/0': 'رأس السنة الهجرية', '10/0': 'عاشوراء', '12/2': 'المولد النبوي', '27/6': 'الإسراء والمعراج', '15/7': 'نص شعبان' }[`${hd}/${hm}`]; if (h) o.push({ n: h, t: 'fest' });
  if (FIXED[md] && (md !== '05-03' || y === YEAR)) o.push({ n: FIXED[md], t: md === '01-01' ? 'newyear' : 'fest' });
  return o;
}

/* ---------- light: sun over the Delta decides the phase ---------- */
function sun(d) {
  const r = Math.PI / 180, n = diff(key(d), d.getFullYear() + '-01-01') + 1, dec = -23.44 * Math.cos(2 * Math.PI * (n + 10) / 365) * r, la = 30.5 * r, b = 2 * Math.PI * (n - 81) / 364;
  const h = Math.acos((Math.sin(-.83 * r) - Math.sin(la) * Math.sin(dec)) / (Math.cos(la) * Math.cos(dec))) / r / 15, eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const noon = 12 - eot / 60 - 31 / 15 - d.getTimezoneOffset() / 60; return [noon - h, noon + h];
}
function light() {
  const d = new Date(), k = key(d), h = d.getHours() + d.getMinutes() / 60, [up, dn] = sun(d), m = d.getMonth();
  let phase = h < up - 1.3 || h > dn + .7 ? 'night' : h < up + .6 ? 'dawn' : h > dn - 1 ? 'sunset' : 'day', occ = '';
  const ev = events(k), pick = ['mine', 'fitr', 'adha', 'newyear'].find(t => ev.some(e => e.t === t));
  occ = pick || (diff(k, S.set.ram) >= 0 && diff(k, S.set.fitr) < 0 ? 'ramadan' : ''); let party = !!ev.length && occ !== 'ramadan', season = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][m];
  const l = S.set.look; if (l !== 'auto') { const [, a, b, c] = LOOKS[l]; phase = a; occ = b || ''; season = c || season; party = !!occ && occ !== 'ramadan' }
  return { phase, season, occ, party, hday: S.set.look === 'ramadan' ? 4 : hijri(k)[0] };
}
const LOOKS = { auto: ['تلقائي'], dawn: ['الفجر', 'dawn'], day: ['الصبح', 'day'], sunset: ['الغروب', 'sunset'], night: ['بالليل', 'night'], ramadan: ['رمضان', 'night', 'ramadan'], fitr: ['عيد الفطر', 'day', 'fitr'], adha: ['عيد الأضحى', 'day', 'adha'], newyear: ['راس السنة', 'night', 'newyear'], spring: ['ربيع', 'day', '', 'spring'], summer: ['صيف', 'day', '', 'summer'], autumn: ['خريف', 'sunset', '', 'autumn'] };
function paintScene() {
  const e = light(), r = document.documentElement; r.dataset.ph = e.phase; r.dataset.oc = e.occ;
  const c = getComputedStyle(r), wall = c.getPropertyValue('--wall').trim(); Scene.set(e, wall); N.bars(wall, e.phase !== 'night');
}
function still() { const v = !S.set.motion || matchMedia('(prefers-reduced-motion:reduce)').matches; document.body.classList.toggle('still', v); Scene.still(v) }

/* ---------- counting ---------- */
const due = (h, k) => h.days.includes(dt(k).getDay()) && k >= h.from && (!h.to || k <= h.to), did = (h, k) => !!S.log[k]?.[h.id];
const habitsOn = k => S.habits.filter(h => due(h, k));
function dayRatio(k) { const t = S.tasks[k] || [], h = habitsOn(k), n = t.length + h.length; return n ? (t.filter(x => x.d).length + h.filter(x => did(x, k)).length) / n : 0 }
function streak(h) { let k = today(), n = 0; if (due(h, k) && !did(h, k)) k = plus(k, -1); for (let i = 0; i < 400 && k >= h.from; i++, k = plus(k, -1)) if (due(h, k)) { if (!did(h, k)) break; n++ } return n }
const mk = m => `${YEAR}-${p2(m + 1)}`, curM = () => { const t = today(); return t < YEAR + '-01-01' ? 0 : t > YEAR + '-12-31' ? 12 : dt(t).getMonth() };
const got = g => Object.values(g.got || {}).reduce((a, b) => a + b, 0);
function share(g, m) { // what this month should bring: whatever is left is spread over the months left
  const c = curM(), before = Object.entries(g.got || {}).reduce((a, [i, v]) => a + (+i < c ? v : 0), 0), left = g.ms.filter(i => i >= c).sort((a, b) => a - b), i = left.indexOf(m);
  if (i < 0) return null; const r = Math.max(0, g.target - before), n = left.length; return Number.isInteger(r) ? Math.round(r * (i + 1) / n) - Math.round(r * i / n) : r / n;
}
const gp = g => g.kind === 'num' ? Math.min(1, g.target ? got(g) / g.target : 0) : g.steps.length ? g.steps.filter(s => s.d).length / g.steps.length : 0;

/* ---------- pieces ---------- */
const I = {
  day: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 3v1.8M12 19.2V21M3 12h1.8M19.2 12H21M5.6 5.6l1.3 1.3M17.1 17.1l1.3 1.3M5.6 18.4l1.3-1.3M17.1 6.9l1.3-1.3"/></svg>',
  week: '<svg viewBox="0 0 24 24"><path d="M5 5v14M9.7 5v14M14.3 5v14M19 5v14"/></svg>',
  month: '<svg viewBox="0 0 24 24"><rect x="4" y="5.5" width="16" height="14.5" rx="3.5"/><path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4"/></svg>',
  goals: '<svg viewBox="0 0 24 24"><path d="M6 21V4c4-2 7 2 12 0v9c-5 2-8-2-12 0"/></svg>',
  habits: '<svg viewBox="0 0 24 24"><path d="M12 21v-9M12 13c0-4-3-6-7-6 0 4 3 6 7 6M12 11c0-4 2.6-7 7-7 0 4.4-3 7-7 7"/></svg>',
  work: '<svg viewBox="0 0 24 24"><path d="M13 3 5 14h6l-1 7 8-11h-6z"/></svg>', quran: '<svg viewBox="0 0 24 24"><path d="M12 7c-2-2-5-2.5-8-2v13c3-.5 6 0 8 2 2-2 5-2.5 8-2V5c-3-.5-6 0-8 2zM12 7v13"/></svg>',
  money: '<svg viewBox="0 0 24 24"><path d="M9 7 7.5 4h9L15 7M9 7h6c3 2 5 5.5 5 8.5 0 3.5-2 5.5-8 5.5s-8-2-8-5.5C4 12.5 6 9 9 7z"/></svg>', life: '<svg viewBox="0 0 24 24"><path d="M12 20C5 15.5 3.5 12 3.5 9a4.3 4.3 0 0 1 8.5-1.5A4.3 4.3 0 0 1 20.5 9c0 3-1.5 6.5-8.5 11z"/></svg>',
  ck: '<svg viewBox="0 0 24 24"><path d="M5 12.5 10 17.5 19.5 7"/></svg>', pr: '<svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>', nx: '<svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg>', star: '<svg viewBox="0 0 24 24"><path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.200 2.8 1-5.9L3.5 9.700l5.9-.8z"/></svg>'
};
const FACE = ['M8 13.5c1.200 3.200 6.8 3.200 8 0z', 'M8.200 14c1.6 2.200 6 2.200 7.6 0', 'M8.5 15h7', 'M8.5 15.8c1.5-1.5 5.5-1.5 7 0', 'M8.200 16.5c1.6-2.8 6-2.8 7.6 0'];
const face = i => `<svg viewBox="0 0 24 24"><circle class="f" cx="12" cy="12" r="9.5"/><path d="${i ? 'M8.8 9.3v.6M15.200 9.3v.6' : 'M7.5 10c.5-1.200 2-1.200 2.5 0M14 10c.5-1.200 2-1.200 2.5 0'}"/><path d="${FACE[i]}"/></svg>`;
const ck = (on, a, extra, lbl) => `<button class="ck" role="checkbox" aria-checked="${!!on}" aria-label="${esc(lbl)}" data-a="${a}" ${extra}><span>${I.ck}</span></button>`;
const taskRow = (t, k) => `<div class="t ${t.a || ''} ${t.d ? 'dn' : ''}">${ck(t.d, 'tick', `data-k="${k}" data-i="${t.id}"`, t.t)}<button class="tx" data-a="task" data-k="${k}" data-i="${t.id}">${esc(t.t)}${t.h ? `<small>الساعة ${ar(t.h)}</small>` : ''}</button></div>`;
const list = k => (S.tasks[k] || []).slice().sort((a, b) => !!a.d - !!b.d || (a.h || '99').localeCompare(b.h || '99')).map(t => taskRow(t, k)).join('');
const head = (t, sub, a, lab) => `<div class="top"><button class="arrow" data-a="${a}" data-d="-1" aria-label="${lab} اللي قبله">${I.pr}</button><div style="flex:1;text-align:center"><h1>${t}</h1><p class="sub">${sub}</p></div><button class="arrow" data-a="${a}" data-d="1" aria-label="${lab} اللي بعده">${I.nx}</button></div>`;
const chip = (v, cur, a, l, cls = '') => `<button type="button" class="chip ${cls}" data-a="${a}" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`;

/* ---------- pages ---------- */
const V = {
  day() {
    const k = U.day, d = dt(k), t = today(), h = new Date().getHours(), rel = diff(k, t), D = S.days[k] || {}, w = wk(k), left = diff(YEAR + '-01-01', t);
    const hi = rel === 0 ? (h >= 4 && h < 12 ? 'صباح الخير' : h >= 12 && h < 17 ? 'نهارك سعيد' : 'مساء الخير') : rel === 1 ? 'بكرة' : rel === -1 ? 'امبارح' : '';
    const old = rel === 0 ? (S.tasks[plus(k, -1)] || []).filter(x => !x.d) : [], hb = habitsOn(k), ev = events(k), n = (S.tasks[k] || []).length;
    return `${head(`${DAY[d.getDay()]} ${ar(d.getDate())} ${MON[d.getMonth()]}`, `${hi ? hi + '، ' : ''}${htx(k)}`, 'mvday', 'اليوم')}
    <div style="text-align:center">${ev.map(e => `<span class="ev">${esc(e.n)}</span> `).join('')}${rel === 0 && left > 0 ? `<span class="ev">${left === 1 ? 'بكرة' : `فاضل ${cnt(left, '', 'يومين', 'أيام', 'يوم')} على`} ${ar(YEAR)}</span>` : ''}${rel ? `<button class="link" data-a="now">ارجع للنهارده</button>` : ''}</div>
    <div class="strip">${Array.from({ length: 7 }, (_, i) => { const x = plus(w, i), e = dt(x); return `<button data-a="goday" data-k="${x}" aria-pressed="${x === k}" class="${x === t ? 'now' : ''} ${S.tasks[x]?.length ? 'has' : ''}">${DSH[e.getDay()]}<b>${ar(e.getDate())}</b><i></i></button>` }).join('')}</div>
    <section><div class="sec"><h2>أهم حاجة في اليوم</h2></div><input class="focus" id="top" data-s="days.${k}.top" value="${esc(D.top)}" placeholder="لو هتعمل حاجة واحدة بس…"></section>
    <section><div class="sec"><h2>تاسكات اليوم</h2>${n ? `<span class="sub">${ar(S.tasks[k].filter(x => x.d).length)} من ${ar(n)}</span>` : ''}</div>
    ${old.length ? `<div class="carry"><span>${cnt(old.length, 'تاسك واحد فاضل', 'تاسكين فاضلين', 'تاسكات فاضلة', 'تاسك فاضل')} من امبارح</span><button class="link" data-a="carry">${old.length > 1 ? "انقلهم" : "انقله"} هنا</button></div>` : ''}${list(k)}
    <form class="add" data-f="addtask" data-k="${k}"><input id="newtask" enterkeyhint="done" autocomplete="off" placeholder="اكتب تاسك جديد" aria-label="تاسك جديد"><button class="main" aria-label="ضيف">+</button></form></section>
    <section><div class="sec"><h2>عادات اليوم</h2><button class="link" data-a="tab" data-v="habits">كل العادات</button></div>${hb.length ? `<div class="chips">${hb.map(x => `<button class="chip o ${x.a}" data-a="hab" data-i="${x.id}" data-k="${k}" aria-pressed="${did(x, k)}" ${rel > 0 ? 'disabled' : ''}>${esc(x.n)}</button>`).join('')}</div>` : `<p class="empty">${S.habits.length ? 'مفيش عادات على اليوم ده.' : 'ضيف عاداتك مرة واحدة وهتظهر هنا كل يوم.'}</p>`}</section>
    <section><div class="sec"><h2>يومك كان عامل إزاي؟</h2></div><div class="moods" role="radiogroup">${MOOD.map((m, i) => `<button role="radio" aria-checked="${D.mood === i}" style="--m:${m[1]}" data-a="mood" data-v="${i}">${face(i)}${m[0]}</button>`).join('')}</div>
    <textarea style="margin-top:12px" data-s="days.${k}.note" placeholder="سطرين عن يومك، أو حاجة تحمد ربنا عليها">${esc(D.note)}</textarea></section>`;
  },
  week() {
    const w = U.week, e = plus(w, 6), a = dt(w), b = dt(e), all = Array.from({ length: 7 }, (_, i) => S.tasks[plus(w, i)] || []).flat();
    return `${head(`${ar(a.getDate())}${a.getMonth() !== b.getMonth() ? ' ' + MON[a.getMonth()] : ''} – ${ar(b.getDate())} ${MON[b.getMonth()]}`, w === wk(today()) ? 'الأسبوع ده' : all.length ? `${ar(all.filter(x => x.d).length)} من ${ar(all.length)} خلصوا` : ar(b.getFullYear()), 'mvweek', 'الأسبوع')}
    <section><div class="sec"><h2>تركيز الأسبوع</h2></div><input class="focus" data-s="weeks.${w}.f" value="${esc(S.weeks[w]?.f)}" placeholder="الأسبوع ده عايز أخلّص…"></section>
    ${Array.from({ length: 7 }, (_, i) => { const k = plus(w, i), d = dt(k), ev = events(k); return `<div class="wd ${k === today() ? 'now' : ''}"><div class="sec"><h3>${DAY[d.getDay()]} ${ar(d.getDate())} <span>${ev.map(x => esc(x.n)).join('، ')}</span></h3><button class="link" data-a="task" data-k="${k}">ضيف</button></div>${list(k)}</div>` }).join('')}`;
  },
  month() {
    const [y, m] = U.mon.split('-').map(Number), k1 = `${U.mon}-01`, len = new Date(y, m, 0).getDate(), pad = (dt(k1).getDay() + 1) % 7, M = S.months[U.mon] || {}, R = M.r || {};
    const days = Array.from({ length: len }, (_, i) => `${U.mon}-${p2(i + 1)}`), evs = days.flatMap(k => events(k).map(e => [k, e.n])), h1 = hijri(k1)[1], h2 = hijri(days[len - 1])[1];
    const gs = y === YEAR ? S.goals.filter(g => g.kind === 'num' ? g.ms.includes(m - 1) : g.steps.some(s => s.m === m - 1)) : [];
    const T = days.flatMap(k => S.tasks[k] || []); let hd = 0, hn = 0; days.filter(k => k <= today()).forEach(k => habitsOn(k).forEach(h => { hn++; hd += did(h, k) }));
    return `${head(`${MON[m - 1]} ${ar(y)}`, h1 === h2 ? HM[h1] : `${HM[h1]} – ${HM[h2]}`, 'mvmon', 'الشهر')}
    <div class="cal">${[6, 0, 1, 2, 3, 4, 5].map(i => `<span>${DSH[i]}</span>`).join('')}${'<i></i>'.repeat(pad)}${days.map(k => { const t = S.tasks[k] || [], as = [...new Set(t.map(x => x.a || 'acc'))].slice(0, 4); return `<button data-a="goday" data-k="${k}" class="${k === today() ? 'now' : ''} ${events(k).length ? 'e' : ''}">${ar(+k.slice(8))}<small>${ar(hijri(k)[0])}</small><span class="dots">${as.map(a => `<i class="${a}" ${a === 'acc' ? 'style="background:var(--soft)"' : ''}></i>`).join('')}</span></button>` }).join('')}</div>
    ${evs.length ? `<div class="evs">${evs.map(([k, n]) => `<p><b>${ar(+k.slice(8))}</b>${esc(n)}</p>`).join('')}</div>` : ''}
    <section><div class="sec"><h2>عنوان الشهر</h2></div><input class="focus" data-s="months.${U.mon}.f" value="${esc(M.f)}" placeholder="${MON[m - 1]} شهر الـ…"></section>
    <section><div class="sec"><h2>نصيب ${MON[m - 1]} من أهدافك</h2></div>${gs.length ? gs.map(g => g.kind === 'num'
      ? (s => `<div class="t ${g.a} ${s !== null && s > 0 && (g.got?.[m - 1] || 0) >= s ? 'dn' : ''}"><button class="tx" data-a="got" data-i="${g.id}" data-m="${m - 1}">${esc(g.t)}<small>${s === null ? `اتعمل ${fmt(g.got?.[m - 1] || 0)} ${esc(g.unit)}` : `${fmt(g.got?.[m - 1] || 0)} من ${fmt(s)} ${esc(g.unit)}`}</small></button><button class="link" data-a="got" data-i="${g.id}" data-m="${m - 1}">سجّل</button></div>`)(share(g, m - 1))
      : g.steps.filter(s => s.m === m - 1).map(s => `<div class="t ${g.a} ${s.d ? 'dn' : ''}">${ck(s.d, 'step', `data-i="${g.id}" data-j="${s.id}"`, s.t)}<span class="tx">${esc(s.t)}<small>${esc(g.t)}</small></span>${s.d ? '' : `<button class="link" data-a="task" data-k="${days.includes(today()) ? today() : k1}" data-t="${esc(s.t)}" data-r="${g.a}">حطه في يوم</button>`}</div>`).join('')).join('')
      : `<p class="empty">الأهداف اللي تقسمها على ${MON[m - 1]} هتظهر هنا.</p><button class="soft" data-a="tab" data-v="goals">روح للأهداف</button>`}</section>
    <section><div class="sec"><h2>مراجعة الشهر</h2></div><div class="nums"><span><b>${ar(T.filter(x => x.d).length)} من ${ar(T.length)}</b>تاسكات خلصت</span><span><b>${hn ? ar(Math.round(hd / hn * 100)) + '٪' : '–'}</b>التزام بالعادات</span></div>
    <div class="stars" role="group" aria-label="تقييم الشهر">${[1, 2, 3, 4, 5].map(i => `<button data-a="rate" data-v="${i}" class="${i <= (R.s || 0) ? 'on' : ''}" aria-label="${ar(i)} من ٥">${I.star}</button>`).join('')}</div>
    ${[['g', 'إيه اللي نجح؟'], ['b', 'إيه اللي عطّلك؟'], ['n', 'هتغيّر إيه الشهر الجاي؟']].map(([f, l]) => `<label>${l}<textarea data-s="months.${U.mon}.r.${f}">${esc(R[f])}</textarea></label>`).join('')}</section>`;
  },
  goals() {
    const all = S.goals, avg = all.length ? all.reduce((a, g) => a + gp(g), 0) / all.length : 0;
    return `<div class="top"><div><h1>أهداف ${ar(YEAR)}</h1><p class="sub">${all.length ? `${cnt(all.length, 'هدف واحد', 'هدفين', 'أهداف', 'هدف')}، خلص منهم ${ar(Math.round(avg * 100))}٪` : 'اكتب الهدف، وقسّمه على الشهور اللي تناسبك.'}</p></div></div>
    <section style="margin-top:14px"><input class="focus" data-s="set.word" value="${esc(S.set.word)}" placeholder="جملة أو نية للسنة دي…" aria-label="نية السنة"></section>
    ${Object.entries(AREAS).map(([a, n]) => `<section class="${a}"><div class="sec"><div class="area">${I[a]}<h2>${n}</h2></div><button class="link" style="color:var(--c)" data-a="goal" data-v="${a}">ضيف هدف</button></div>${all.filter(g => g.a === a).map(g => `<div class="g"><button data-a="gopen" data-i="${g.id}"><h3>${esc(g.t)}</h3><span class="sub">${g.kind === 'num' ? `${fmt(got(g))} من ${fmt(g.target)} ${esc(g.unit)}` : g.steps.length ? `${ar(g.steps.filter(s => s.d).length)} من ${cnt(g.steps.length, 'خطوة واحدة', 'خطوتين', 'خطوات', 'خطوة')}` : 'لسه من غير خطوات'}</span><div class="bar"><i style="width:${gp(g) * 100}%"></i></div></button></div>`).join('') || `<p class="empty">${{ work: 'مثلاً: أخلّص كورس ETAP، أو أقرا كتاب في الحماية.', quran: 'مثلاً: ختمة كل شهر.', money: 'مثلاً: أوفّر مبلغ معين آخر السنة.', life: 'مثلاً: أمشي ١٠٠ كيلو، أو سفرية في الصيف.' }[a]}</p>`}</section>`).join('')}`;
  },
  habits() {
    const w = wk(today()), t = today(), hs = S.habits.filter(h => !h.to), sug = [['الفجر حاضر', 'quran'], ['ورد القرآن', 'quran'], ['أذكار الصباح والمساء', 'quran'], ['مذاكرة نص ساعة', 'work'], ['تسجيل المصاريف', 'money'], ['مشي', 'life'], ['نوم بدري', 'life']].filter(s => !hs.some(h => h.n === s[0]));
    const m = U.now.slice(0, 7);
    return `<div class="top"><h1>العادات</h1><button class="main" data-a="habit">عادة جديدة</button></div>
    ${hs.map(h => { let a = 0, b = 0; for (let k = m + '-01'; k <= t; k = plus(k, 1)) if (due(h, k)) { b++; a += did(h, k) } const s = streak(h); return `<div class="h ${h.a}"><div class="sec"><button class="nm hand" data-a="habit" data-i="${h.id}">${esc(h.n)}</button><span class="sub">${s > 1 ? `${cnt(s, '', 'مرتين', 'مرات', 'مرة')} ورا بعض` : b ? `${ar(Math.round(a / b * 100))}٪ الشهر ده` : ''}</span></div><div class="days">${Array.from({ length: 7 }, (_, i) => { const k = plus(w, i), D = dt(k).getDay(), off = !h.days.includes(D); return `<button data-a="hab" data-i="${h.id}" data-k="${k}" class="${did(h, k) ? 'on' : off ? 'off' : ''} ${k === t ? 'now' : ''}" ${off || k > t ? 'disabled' : ''} aria-label="${esc(h.n)} ${DAY[D]}" aria-pressed="${did(h, k)}"><i>${I.ck}</i>${DSH[D]}</button>` }).join('')}</div></div>` }).join('')}
    ${sug.length && hs.length < 5 ? `<section><div class="sec"><h2>${hs.length ? 'اقتراحات' : 'ابدأ بحاجة صغيرة'}</h2></div><div class="chips">${sug.map(s => `<button class="chip o ${s[1]}" data-a="sug" data-n="${s[0]}" data-v="${s[1]}">${s[0]}</button>`).join('')}</div></section>` : ''}
    <section><div class="sec"><h2>السنة بلون أيامك</h2></div><p class="sub">كل مربع يوم، ولونه من إجابتك على «يومك كان عامل إزاي؟»</p>
    <div class="pix" dir="rtl">${MON.map((n, i) => `<div>${ar(i + 1)}${Array.from({ length: new Date(YEAR, i + 1, 0).getDate() }, (_, d) => { const k = `${mk(i)}-${p2(d + 1)}`, v = S.days[k]?.mood; return `<i class="${k === t ? 'now' : ''}" ${v != null ? `style="background:${MOOD[v][1]}"` : ''}></i>` }).join('')}</div>`).join('')}</div>
    <div class="key">${MOOD.map(x => `<span><i style="background:${x[1]}"></i>${x[0]}</span>`).join('')}</div></section>`;
  }
};
const TABS = [['day', 'اليوم'], ['week', 'الأسبوع'], ['month', 'الشهر'], ['goals', 'الأهداف'], ['habits', 'العادات']];

function place() {
  const w = Math.min(innerWidth, 560) / 400, open = U.tab === 'day', cut = open ? 0 : 128 * w;
  $('#book').style.marginTop = Math.round(294 * w - cut) + 'px'; $('#scene').style.transform = `translateY(${-cut}px)`;
}
function draw(turn) {
  const p = $('#page'); p.innerHTML = V[U.tab]();
  if (turn !== undefined) { p.style.setProperty('--from', turn * -26 + 'px'); p.style.setProperty('--rise', turn ? '0' : '14px'); p.style.animation = 'none'; p.offsetWidth; p.style.animation = '' }
  $('#tabs').innerHTML = TABS.map(([v, n]) => `<button role="tab" data-a="tab" data-v="${v}" aria-selected="${v === U.tab}">${I[v]}${n}</button>`).join('');
  place(); Scene.progress(dayRatio(today()));
}
const go = tab => { U.tab = tab; scrollTo(0, 0); draw(0) };
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600) }

/* ---------- sheets ---------- */
let F = null; // what the open sheet is editing
const dlg = $('#dlg'), sheet = html => { $('#dbox').innerHTML = html; if (!dlg.open) dlg.showModal() }, close = () => { dlg.close(); F = null };
const areaChips = () => `<div class="chips">${Object.entries(AREAS).map(([a, n]) => chip(a, F.a, 'pick', n, 'o ' + a)).join('')}</div>`;
const acts = (del) => `<div class="acts"><button class="main" data-a="ok">احفظ</button>${del ? '<button type="button" class="del" data-a="del">امسح</button>' : ''}<button type="button" class="link" data-a="close">إلغاء</button></div>`;
const keep = () => dlg.querySelectorAll('[name]').forEach(e => { if (F) F[e.name] = e.value });
const SH = {
  task: () => `<h2>${F.id ? 'تعديل التاسك' : 'تاسك جديد'}</h2><label>التاسك<input name="t" id="f-t" value="${esc(F.t)}" autocomplete="off"></label><div class="row2"><label>اليوم<input name="k" type="date" value="${F.k}"></label><label>الساعة<input name="h" type="time" value="${F.h || ''}"></label></div>${areaChips()}${acts(F.id)}`,
  habit: () => `<h2>${F.id ? 'تعديل العادة' : 'عادة جديدة'}</h2><label>العادة<input name="n" id="f-n" value="${esc(F.n)}" autocomplete="off"></label>${areaChips()}<label>الأيام</label><div class="chips">${[6, 0, 1, 2, 3, 4, 5].map(d => `<button type="button" class="chip" data-a="wday" data-v="${d}" aria-pressed="${F.days.includes(d)}">${DSH[d]}</button>`).join('')}</div>${acts(F.id)}`,
  goal: () => `<h2>${F.id ? 'تعديل الهدف' : 'هدف جديد'}</h2><label>الهدف<input name="t" id="f-t" value="${esc(F.t)}" autocomplete="off"></label>${areaChips()}
    ${F.id ? '' : `<label>هتقيسه إزاي؟</label><div class="chips">${chip('num', F.kind, 'kind', 'برقم')}${chip('steps', F.kind, 'kind', 'بخطوات')}</div>`}
    ${F.kind === 'num' ? `<div class="row2"><label>الرقم المطلوب<input name="target" inputmode="decimal" value="${F.target ? fmt(F.target) : ''}" placeholder="٦٠٬٠٠٠"></label><label>الوحدة<input name="unit" value="${esc(F.unit)}" placeholder="جنيه، صفحة…"></label></div>
    <label>الشهور اللي هتشتغل فيها</label><div class="ms">${MON.map((n, i) => `<button type="button" data-a="gm" data-v="${i}" aria-pressed="${F.ms.includes(i)}">${n}</button>`).join('')}</div><p class="sub" style="margin-top:8px">الرقم بيتقسم عليهم بالتساوي، ولو قصّرت في شهر الباقي بيتوزع على اللي بعده.</p>` : F.id ? '' : '<p class="sub" style="margin-top:10px">بعد الحفظ هتكتب الخطوات وتختار شهر لكل خطوة.</p>'}${acts(F.id)}`,
  gopen: () => {
    const g = S.goals.find(x => x.id === F.i), c = curM(); return `<div class="${g.a}"><h2>${esc(g.t)}</h2><p class="sub">${AREAS[g.a]}</p><div class="bar"><i style="width:${gp(g) * 100}%"></i></div><div style="margin-top:12px">${g.kind === 'num'
      ? MON.map((n, m) => { const s = share(g, m), v = g.got?.[m] || 0; return g.ms.includes(m) || v ? `<div class="mrow ${m === c ? 'now' : ''}"><b>${n}</b><span>${fmt(v)}${s === null ? '' : ` من ${fmt(s)}`} ${esc(g.unit)}</span><button class="link" data-a="got" data-i="${g.id}" data-m="${m}">سجّل</button></div>` : '' }).join('')
      : MON.map((n, m) => { const s = g.steps.filter(x => x.m === m); return s.length ? `<h3 style="margin-top:12px;color:var(--c)">${n}</h3>${s.map(x => `<div class="t ${x.d ? 'dn' : ''}">${ck(x.d, 'step', `data-i="${g.id}" data-j="${x.id}"`, x.t)}<span class="tx">${esc(x.t)}</span><button class="del" data-a="sdel" data-j="${x.id}">امسح</button></div>`).join('')}` : '' }).join('') + `<form data-f="addstep" style="margin-top:16px"><div class="row2" style="grid-template-columns:1.7fr 1fr"><input name="t" id="newstep" placeholder="خطوة جديدة" aria-label="خطوة جديدة" autocomplete="off"><select name="m" aria-label="شهر الخطوة">${MON.map((n, i) => `<option value="${i}" ${i === (F.m ?? Math.min(c, 11)) ? 'selected' : ''}>${n}</option>`).join('')}</select></div><button class="main" style="margin-top:10px">ضيف الخطوة</button></form>`}</div>
    <div class="acts"><button class="soft" data-a="goal" data-i="${g.id}">تعديل الهدف</button><button class="link" data-a="close">تمام</button></div></div>` },
  got: () => { const g = S.goals.find(x => x.id === F.i), s = share(g, F.m); return `<h2>${esc(g.t)}</h2><p class="sub">${MON[F.m]}${s === null ? '' : `، المطلوب ${fmt(s)} ${esc(g.unit)}`}</p><label>إجمالي اللي اتعمل في ${MON[F.m]}<input name="v" id="f-v" inputmode="decimal" value="${g.got?.[F.m] ? fmt(g.got[F.m]) : ''}" placeholder="٠"></label>${acts()}` },
  settings: () => `<h2>الإعدادات</h2><label>جو الخلفية</label><div class="chips">${Object.entries(LOOKS).map(([k, v]) => chip(k, S.set.look, 'look', v[0])).join('')}</div><p class="sub" style="margin-top:6px">«تلقائي» بيمشي مع الساعة والموسم ورمضان والأعياد.</p>
    <label class="sw">خلفية متحركة<input type="checkbox" id="motion" ${S.set.motion ? 'checked' : ''}></label>
    <label>مواعيد رمضان والأعياد</label><p class="sub">تقديرات فلكية. عدّلها بعد إعلان دار الإفتاء.</p>${[['ram', 'أول رمضان'], ['fitr', 'عيد الفطر'], ['adha', 'عيد الأضحى']].map(([f, n]) => `<div class="mrow"><span>${n}</span><input type="date" style="width:170px" data-d="${f}" value="${S.set[f]}" aria-label="${n}"></div>`).join('')}
    <label>مناسباتك</label><p class="sub">في يومها الشباك بيتزين بالبلالين.</p>${S.occ.map(o => `<div class="mrow"><span>${esc(o.n)}، ${ar(+o.md.slice(3))} ${MON[+o.md.slice(0, 2) - 1]}</span><button class="del" data-a="odel" data-i="${o.id}">امسح</button></div>`).join('')}
    <form data-f="addocc" style="margin-top:8px"><div class="row2"><input name="n" placeholder="عيد ميلاد، خطوبة…" aria-label="اسم المناسبة" autocomplete="off"><input name="d" type="date" value="${YEAR}-01-01" aria-label="تاريخ المناسبة"></div><button class="soft" style="margin-top:8px">ضيف المناسبة</button></form>
    <label>بياناتك</label><p class="sub">متسجلة على الموبايل بس. خد نسخة احتياطية قبل ما تغيّر الموبايل.</p><div class="chips"><button class="soft" data-a="exp">احفظ نسخة</button><button class="soft" data-a="imp">رجّع نسخة</button><button class="soft" data-a="upd">شوف التحديثات</button></div><p class="sub" style="margin-top:14px">نسخة ${esc(N.version())}</p><div class="acts"><button class="main" data-a="close">تمام</button></div>`
};
const open = (type, f) => { F = { type, ...f }; sheet(SH[type]()); dlg.scrollTop = 0; const e = dlg.querySelector('#f-t,#f-n,#f-v'); if (e && !F.id) e.focus(); else document.activeElement?.blur() };
const re = () => { const s = dlg.scrollTop; $('#dbox').innerHTML = SH[F.type](); dlg.scrollTop = s };

function put(k, t) { (S.tasks[k] ||= []).push(t) }
function cut(k, i) { const l = S.tasks[k] || [], x = l.findIndex(t => t.id === i); const [t] = x < 0 ? [] : l.splice(x, 1); if (!l.length) delete S.tasks[k]; return t }
const cheer = k => { if (k !== today()) return; const r = dayRatio(k); Scene.progress(r, r === 1); if (r === 1) toast('خلصت يومك كله. القطة مبسوطة بيك') };

const A = {
  tab: e => go(e.v), now: () => { U.day = today(); draw(0) },
  mvday: e => { U.day = plus(U.day, +e.d); draw(+e.d) }, mvweek: e => { U.week = plus(U.week, 7 * e.d); draw(+e.d) },
  mvmon: e => { const [y, m] = U.mon.split('-').map(Number), d = new Date(y, m - 1 + +e.d, 1, 12); U.mon = key(d).slice(0, 7); draw(+e.d) },
  goday: e => { const same = U.tab === 'day', s = same ? Math.sign(diff(e.k, U.day)) : 0; U.day = e.k; same ? draw(s) : go('day') },
  tick: (e, b) => { const t = S.tasks[e.k].find(x => x.id === e.i); t.d = !t.d; save(); b.setAttribute('aria-checked', t.d); b.parentElement.classList.toggle('dn', t.d); setTimeout(() => { draw(); if (t.d) cheer(e.k) }, 320) },
  hab: e => { const l = S.log[e.k] ||= {}; if (l[e.i]) delete l[e.i]; else l[e.i] = 1; save(); draw(); if (l[e.i]) cheer(e.k) },
  mood: e => { const d = S.days[U.day] ||= {}; if (d.mood === +e.v) delete d.mood; else d.mood = +e.v; save(); draw() },
  carry: () => { const y = plus(U.day, -1); (S.tasks[y] || []).filter(t => !t.d).forEach(t => put(U.day, cut(y, t.id))); save(); draw() },
  rate: e => { const m = S.months[U.mon] ||= {}, r = m.r ||= {}; r.s = r.s === +e.v ? 0 : +e.v; save(); draw() },
  task: e => { const t = e.i && S.tasks[e.k].find(x => x.id === e.i); open('task', t ? { ...t, k: e.k, k0: e.k } : { t: e.t || '', k: e.k, a: e.r || 'work', h: '' }) },
  habit: e => { const h = e.i && S.habits.find(x => x.id === e.i); open('habit', h ? { ...h, days: [...h.days] } : { n: '', a: 'quran', days: [0, 1, 2, 3, 4, 5, 6] }) },
  sug: e => { S.habits.push({ id: id(), n: e.n, a: e.v, days: [0, 1, 2, 3, 4, 5, 6], from: today() }); save(); draw() },
  goal: e => { const g = e.i && S.goals.find(x => x.id === e.i); open('goal', g ? { ...g, ms: [...(g.ms || [])] } : { t: '', a: e.v, kind: e.v === 'work' || e.v === 'life' ? 'steps' : 'num', unit: e.v === 'money' ? 'جنيه' : '', ms: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }) },
  gopen: e => open('gopen', { i: e.i }),
  got: e => open('got', { i: e.i, m: +e.m, back: F?.type === 'gopen' }),
  step: e => { const g = S.goals.find(x => x.id === e.i), s = g.steps.find(x => x.id === e.j); s.d = !s.d; save(); draw(); if (F) re(); if (s.d) Scene.progress(dayRatio(today()), true) },
  sdel: e => { const g = S.goals.find(x => x.id === F.i); g.steps = g.steps.filter(s => s.id !== e.j); save(); draw(); re() },
  pick: e => { keep(); F.a = e.v; re() }, kind: e => { keep(); F.target = num(F.target); F.kind = e.v; re() },
  wday: e => { keep(); const d = +e.v; F.days = F.days.includes(d) ? F.days.filter(x => x !== d) : [...F.days, d]; re() },
  gm: e => { keep(); F.target = num(F.target); const m = +e.v; F.ms = F.ms.includes(m) ? F.ms.filter(x => x !== m) : [...F.ms, m].sort((a, b) => a - b); re() },
  settings: () => open('settings', {}), close,
  look: e => { S.set.look = e.v; save(); paintScene(); re() },
  odel: e => { S.occ = S.occ.filter(o => o.id !== e.i); save(); paintScene(); draw(); re() },
  exp: () => N.exportFile(`planner-2027-${today()}.json`), imp: () => N.importFile(), upd: () => { toast('بشوف…'); N.checkUpdate() },
  del: (e, b) => {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'متأكد؟ امسح'; return }
    if (F.type === 'task') cut(F.k0, F.id); if (F.type === 'goal') S.goals = S.goals.filter(g => g.id !== F.id);
    if (F.type === 'habit') { const h = S.habits.find(x => x.id === F.id); if (Object.values(S.log).some(l => l[h.id])) h.to = plus(today(), -1); else S.habits = S.habits.filter(x => x !== h); delete S.log[today()]?.[h.id] }
    save(); close(); draw();
  },
  ok: () => {
    keep(); const f = F;
    if (f.type === 'got') { const g = S.goals.find(x => x.id === f.i), v = num(f.v); g.got ||= {}; if (v) g.got[f.m] = v; else delete g.got[f.m]; save(); draw(); return f.back ? open('gopen', { i: f.i }) : close() }
    const name = (f.type === 'habit' ? f.n : f.t).trim(); if (!name) return toast('اكتب الاسم الأول.');
    if (f.type === 'task') { if (!f.k) return toast('اختار اليوم.'); const old = f.id && cut(f.k0, f.id); put(f.k, { id: f.id || id(), t: name, a: f.a, h: f.h || '', d: old ? old.d : false }) }
    if (f.type === 'habit') { if (!f.days.length) return toast('اختار يوم واحد على الأقل.'); const h = S.habits.find(x => x.id === f.id), v = { n: name, a: f.a, days: f.days }; h ? Object.assign(h, v) : S.habits.push({ id: id(), from: today(), ...v }) }
    if (f.type === 'goal') {
      const v = { t: name, a: f.a }; if (f.kind === 'num') { v.target = num(f.target); v.unit = f.unit.trim(); v.ms = f.ms; if (!v.target) return toast('اكتب الرقم المطلوب.'); if (!v.ms.length) return toast('اختار شهر واحد على الأقل.') }
      const g = S.goals.find(x => x.id === f.id); if (g) Object.assign(g, v); else { const n = { id: id(), kind: f.kind, ms: [], got: {}, steps: [], ...v }; S.goals.push(n); save(); draw(); return open('gopen', { i: n.id }) }
    }
    save(); close(); draw();
  }
};
const Fm = {
  addtask: (f, el) => { const i = el.querySelector('input'), t = i.value.trim(); if (!t) return i.focus(); put(f.k, { id: id(), t, a: '', h: '', d: false }); save(); draw(); $('#newtask').focus({ preventScroll: true }) },
  addstep: (f, el) => { const t = el.t.value.trim(); if (!t) return el.t.focus(); F.m = +el.m.value; S.goals.find(g => g.id === F.i).steps.push({ id: id(), t, m: F.m, d: false }); save(); draw(); re(); $('#newstep').focus() },
  addocc: (f, el) => { const n = el.n.value.trim(), d = el.d.value; if (!n || !d) return toast('اكتب الاسم والتاريخ.'); S.occ.push({ id: id(), n, md: d.slice(5) }); save(); paintScene(); draw(); re() }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) { A[b.dataset.a](b.dataset, b); return } if (e.target === dlg) close() });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target; Fm[f.dataset.f]?.(f.dataset, f) });
dlg.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input[name]') && F && ['task', 'habit', 'goal', 'got'].includes(F.type)) { e.preventDefault(); A.ok() } });
dlg.addEventListener('close', () => { F = null });
let st; document.addEventListener('input', e => {
  const p = e.target.dataset.s; if (!p) return; const ks = p.split('.'), l = ks.pop(); let o = S; for (const k of ks) o = o[k] ||= {};
  if (e.target.value) o[l] = e.target.value; else delete o[l]; clearTimeout(st); st = setTimeout(() => { st = 0; save() }, 400);
});
document.addEventListener('change', e => { const t = e.target; if (t.id === 'motion') { S.set.motion = t.checked; save(); still() } if (t.dataset.d && t.value) { const o = { ...S.set, [t.dataset.d]: t.value }; if (diff(o.fitr, o.ram) < 29 || diff(o.fitr, o.ram) > 30) toast('خلي بالك: رمضان لازم يبقى ٢٩ أو ٣٠ يوم.'); S.set = o; save(); paintScene(); draw() } });
addEventListener('resize', place);
addEventListener('scroll', () => Scene.show(scrollY < parseInt($('#book').style.marginTop)), { passive: true });

/* swipe between days, weeks and months */
let sx, sy; const pg = $('#page'); pg.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY }, { passive: true });
pg.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy, a = { day: 'mvday', week: 'mvweek', month: 'mvmon' }[U.tab]; if (a && !e.target.matches('input,textarea') && Math.abs(dx) > 70 && Math.abs(dy) < 45) A[a]({ d: dx > 0 ? 1 : -1 }) }, { passive: true });

/* ---------- called by the app ---------- */
window.onBack = () => { if (dlg.open) { close(); return true } if (U.tab !== 'day') { go('day'); return true } if (U.day !== today()) { A.now(); return true } return false };
window.onNote = toast;
window.onImport = s => { try { const d = JSON.parse(s); if (!Array.isArray(d.goals) || typeof d.tasks !== 'object') throw 0; S = migrate(d); save(); close(); still(); paintScene(); draw(0); toast('النسخة رجعت.') } catch (e) { toast('الملف ده مش نسخة من البلانر.') } };
window.onUpdate = v => { if (v === 'error') toast('مفيش نت دلوقتي، جرّب بعدين.'); else if (!v) toast('عندك آخر نسخة.'); else { toast('فيه نسخة ' + v + '، هتنزل دلوقتي.'); N.downloadUpdate() } };
function tick() { const t = today(); if (t !== U.now) { if (U.day === U.now) U.day = t; if (U.week === wk(U.now)) U.week = wk(t); if (U.mon === U.now.slice(0, 7)) U.mon = t.slice(0, 7); U.now = t; if (!document.activeElement?.matches('input,textarea')) draw() } paintScene() }
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (st) { clearTimeout(st); st = 0; save() } } else tick() }); setInterval(tick, 60000);

Scene.init($('#cv')); still(); paintScene(); draw(0);
