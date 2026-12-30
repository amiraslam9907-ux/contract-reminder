'use strict';
const VERSION = '1.0.0'; // keep in sync with sw.js
const KEY = 'contracts-v1';
const T = Terms, $ = s => document.querySelector(s);
const pad2 = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const fmt = (d, o = { day: 'numeric', month: 'long', year: 'numeric' }) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(Date.parse(d));
const euro = v => new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(v);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const uid = () => crypto.randomUUID();

function h(tag, props = {}, ...kids) { // builds elements; text is always inserted as text, never as HTML
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k in e && !k.startsWith('aria') && k !== 'list') e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.flat(3).filter(x => x !== null && x !== undefined && x !== false));
  return e;
}
const btn = (label, onclick, cls = '') => h('button', { type: 'button', class: cls, onclick }, label);

/* ---------- data ---------- */
const empty = () => ({ items: [], me: { name: '', address: '' }, tipSeen: false });
let data = empty(), demo = false;
function clean(raw) { // accepts only what the app understands, for saved data and for imports
  const str = (v, n = 200) => typeof v === 'string' ? v.slice(0, n) : '';
  const date = v => T.isDate(v) ? v : '';
  const num = (v, max) => Number.isFinite(v) && v >= 0 && v <= max ? v : null;
  const items = (Array.isArray(raw?.items) ? raw.items : []).map(x => {
    if (!x || !str(x.name).trim() || num(x.price, 1e5) === null) return null;
    const type = x.type === 'subscription' ? 'subscription' : 'contract';
    const kind = Object.hasOwn(T.KINDS, x.kind) && T.KINDS[x.kind].type === type ? x.kind : type;
    const n = x.notice, months = v => Number.isInteger(v) && v >= 0 && v <= 120 ? v : 0;
    const p = x.priceUp;
    return {
      id: str(x.id, 60) || uid(), type, kind, name: str(x.name, 80).trim(), price: x.price, every: Object.hasOwn(T.EVERY, x.every) ? x.every : 'month',
      nextPay: date(x.nextPay), start: date(x.start), term: months(x.term), renew: months(x.renew),
      notice: n && Number.isInteger(n.n) && n.n >= 0 && n.n <= 400 && ['d', 'w', 'm'].includes(n.unit) ? { n: n.n, unit: n.unit } : null,
      trialEnd: date(x.trialEnd), rare: x.rare === true, number: str(x.number, 60),
      history: (Array.isArray(x.history) ? x.history : []).filter(q => q && T.isDate(q.until) && num(q.price, 1e5) !== null && Object.hasOwn(T.EVERY, q.every)).map(q => ({ until: q.until, price: q.price, every: q.every })).slice(-20),
      priceUp: p && T.isDate(p.from) && T.isDate(p.told) && num(p.price, 1e5) !== null ? { from: p.from, told: p.told, price: p.price, done: p.done === true } : null,
      cancelled: x.cancelled && T.isDate(x.cancelled.on) ? { on: x.cancelled.on, end: date(x.cancelled.end), confirmed: x.cancelled.confirmed === true } : null,
      reminder: date(x.reminder),
    };
  }).filter(Boolean);
  return { items, me: { name: str(raw?.me?.name, 100), address: str(raw?.me?.address, 300) }, tipSeen: raw?.tipSeen === true };
}
let blocked = false;
try {
  const raw = localStorage.getItem(KEY);
  if (raw) { try { data = clean(JSON.parse(raw)); } catch { localStorage.setItem(KEY + '-damaged', raw); } } // keep unreadable data instead of overwriting it
} catch { blocked = true; }
function save() {
  if (demo) return;
  try { localStorage.setItem(KEY, JSON.stringify(data)); blocked = false; }
  catch { blocked = true; toast("Your data couldn't be saved on this device."); }
}
const find = id => data.items.find(x => x.id === id);
function update(id, change) { data.items = data.items.map(x => x.id === id ? { ...x, ...change } : x); save(); }

function example() { // invented data for people who just want to look around
  const t = today(), back = n => T.addMonths(t, -n), base = { every: 'month', history: [] };
  return clean({ me: { name: 'Alex Example', address: 'Musterstraße 1\n12345 Musterstadt' }, tipSeen: true, items: [
    { ...base, type: 'contract', kind: 'gym', name: 'City Gym', price: 34.9, start: T.addDays(back(11), 14), term: 12, notice: { n: 1, unit: 'm' }, renew: 0, nextPay: T.addDays(t, 6), number: 'CG-1234' },
    { ...base, type: 'contract', kind: 'phone', name: 'Phone plan', price: 19.99, start: back(30), term: 24, notice: { n: 1, unit: 'm' }, renew: 0, nextPay: T.addDays(t, 11) },
    { ...base, type: 'contract', kind: 'internet', name: 'Home internet', price: 39.99, start: back(9), term: 24, notice: { n: 1, unit: 'm' }, renew: 0 },
    { ...base, type: 'contract', kind: 'insurance', name: 'Liability insurance', price: 62, every: 'year', start: back(20), term: 12, notice: { n: 3, unit: 'm' }, renew: 12 },
    { ...base, type: 'subscription', kind: 'streaming', name: 'Film streaming', price: 13.99, nextPay: T.addDays(t, 4), rare: true },
    { ...base, type: 'subscription', kind: 'software', name: 'Photo storage', price: 2.99, nextPay: T.addDays(t, 17) },
    { ...base, type: 'subscription', kind: 'software', name: 'Language app (trial)', price: 79.99, every: 'year', trialEnd: T.addDays(t, 5) },
  ] });
}

/* ---------- helpers for the pages ---------- */
const active = () => data.items.filter(x => T.running(x, today()));
const counted = () => active().filter(x => !T.inTrial(x, today()));
function deadlineOf(x) { // the next thing to do -> { last, by, end, special } or null
  if (x.cancelled) return null;
  const t = today(), sp = T.specialRight(x, t), st = T.status(x, t);
  const reg = st.state === 'deadline' ? { last: st.last, end: st.end, pay: st.pay, trial: st.trial, first: st.first } : null;
  const hit = sp && (!reg || sp.last < reg.last) ? { last: sp.last, end: sp.end, special: true, why: sp.why } : reg;
  return hit && { ...hit, by: T.suggested(x, hit.last, t) };
}
const urgency = d => { const n = T.daysBetween(today(), d); return n <= 14 ? 'red' : n <= 45 ? 'amber' : 'calm'; };
const inDays = d => { const n = T.daysBetween(today(), d); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 60 ? `in ${n} days` : `in ${Math.round(n / 30.4)} months`; };
const tile = (d, cls) => h('span', { class: 'tile ' + cls, 'aria-hidden': 'true' }, h('small', {}, fmt(d, { month: 'short' })), h('b', {}, fmt(d, { day: 'numeric' })));
const noticeText = x => plural(x.notice.n, { d: 'day', w: 'week', m: 'month' }[x.notice.unit]);
const price = x => `${euro(x.price)} ${T.EVERY[x.every].label}`;

let toastTimer;
function toast(text) { const e = $('#toast'); e.textContent = text; e.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { e.hidden = true; }, 5000); }
function sure(button, label, action) { // second tap confirms
  if (button.dataset.sure) { action(); return; }
  button.dataset.sure = '1'; const old = button.textContent; button.textContent = label;
  setTimeout(() => { if (button.isConnected) { button.textContent = old; delete button.dataset.sure; } }, 5000);
}
function saveFile(file) {
  const url = URL.createObjectURL(file), a = h('a', { href: url });
  if (file.type !== 'text/calendar') a.download = file.name; // the iPhone opens calendar entries directly
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* ---------- pages ---------- */
let view = { page: 'home' };
const PAGES = {
  home() {
    if (!data.items.length) return [h('section', { class: 'card stack' }, h('h2', {}, 'Never miss a cancellation deadline'),
      h('p', {}, 'Add your contracts and subscriptions. The app works out when to cancel, puts reminders in your calendar and writes the German letter.'),
      btn('Add the first one', () => go('form'), 'primary'), btn('Import a backup or list', () => go('more')), btn('Look around with example data', () => { demo = true; data = example(); go('home'); }, 'link'),
      h('p', { class: 'hint' }, 'Everything you enter stays on this device.'))];
    const rows = [], anytime = [], todo = [], gone = [], done = [];
    for (const x of data.items) {
      if (!T.running(x, today())) { done.push(x); continue; }
      if (x.cancelled) { gone.push(x); continue; }
      const d = deadlineOf(x);
      if (d) rows.push([x, d]); else if (T.status(x, today()).state === 'incomplete') todo.push(x); else anytime.push(x);
    }
    rows.sort((a, b) => a[1].by < b[1].by ? -1 : 1);
    const line = (x, lead, text, extra) => h('li', {}, h('button', { type: 'button', class: 'row', onclick: () => go('detail', x.id) }, lead, h('span', { class: 'grow' }, h('b', {}, x.name), h('span', { class: 'hint' }, text), extra)));
    const deadlineText = (x, d) => d.special ? `Price increase: you can leave early. Cancel ${inDays(d.by)}` : d.trial ? `Free trial: cancel ${inDays(d.by)} to pay nothing`
      : x.type === 'subscription' ? `Cancel ${inDays(d.by)} to avoid ${euro(x.price)}` : `Cancel ${inDays(d.by)} to leave on ${fmt(d.end, { day: 'numeric', month: 'short', year: 'numeric' })}`;
    const contracts = rows.filter(([x, d]) => x.type === 'contract' || d.trial), subs = rows.filter(([x, d]) => x.type !== 'contract' && !d.trial);
    const list = rs => h('ul', { class: 'list' }, rs.map(([x, d]) => line(x, tile(d.by, urgency(d.by)), deadlineText(x, d), x.reminder && x.reminder === d.last ? h('span', { class: 'tag' }, 'Reminder created') : null)));
    const part = (title, body, note) => h('section', { class: 'card stack' }, h('h2', {}, title), note && h('p', { class: 'hint' }, note), body);
    const icon = s => h('span', { class: 'tile plain', 'aria-hidden': 'true' }, s);
    return [
      contracts.length ? part('Deadlines', list(contracts), 'The date is the day to cancel by. It is a week before the last possible day.') : null,
      todo.length ? part('Details missing', h('ul', { class: 'list' }, todo.map(x => line(x, icon('?'), x.type === 'contract' ? 'Add the start date and notice period' : 'Add the next payment date')))) : null,
      gone.length ? part('Cancelled', h('ul', { class: 'list' }, gone.map(x => line(x, icon(x.cancelled.confirmed ? '✓' : '…'), (x.cancelled.end ? `Ends on ${fmt(x.cancelled.end)}. ` : '') + (x.cancelled.confirmed ? 'Confirmed' : T.daysBetween(x.cancelled.on, today()) >= 14 ? 'No confirmation for 2 weeks: ask the company' : 'Waiting for confirmation'))))) : null,
      anytime.length ? part('Can be cancelled any time', h('ul', { class: 'list' }, anytime.map(x => line(x, icon('↗'), `If you cancel today, it ends on ${fmt(T.status(x, today()).end)}`)))) : null,
      subs.length ? part('Subscriptions', list(subs), 'The date is 2 days before the next payment.') : null,
      done.length ? part('Ended', h('ul', { class: 'list' }, done.map(x => line(x, icon('–'), `Ended on ${fmt(x.cancelled.end)}`)))) : null,
      btn('Add contract or subscription', () => go('form'), 'primary'),
    ];
  },

  costs() {
    const items = counted().sort((a, b) => T.monthly(b) - T.monthly(a)), sum = xs => xs.reduce((s, x) => s + T.monthly(x), 0);
    if (!active().length) return [h('section', { class: 'card stack' }, h('h2', {}, 'Your monthly costs'), h('p', {}, 'Add a contract or subscription to see what you pay each month.'), btn('Add', () => go('form'), 'primary'))];
    const total = sum(items), max = Math.max(...items.map(T.monthly), 0.01);
    const group = t => sum(items.filter(x => x.type === t)), trials = active().filter(x => T.inTrial(x, today())), rare = items.filter(x => x.rare && !x.cancelled);
    const next = active().map(x => {
      const d = T.inTrial(x, today()) ? x.trialEnd : T.nextPayment(x, today());
      return d && !(x.cancelled?.end && d > x.cancelled.end) ? [d, x] : null;
    }).filter(Boolean).sort((a, b) => a[0] < b[0] ? -1 : 1).slice(0, 6);
    return [
      h('section', { class: 'card stack' }, h('h2', {}, 'You pay per month'), h('p', { class: 'total' }, euro(total)), h('p', {}, `${euro(total * 12)} a year. Contracts ${euro(group('contract'))}, subscriptions ${euro(group('subscription'))} a month.`),
        trials.length ? h('p', { class: 'hint' }, `After free trials: ${euro(sum(trials))} more a month.`) : null),
      rare.length ? h('section', { class: 'card stack note' }, h('h2', {}, 'Rarely used'), h('p', {}, `Cancelling ${rare.map(x => x.name).join(', ')} would save ${euro(sum(rare) * 12)} a year.`)) : null,
      next.length ? h('section', { class: 'card stack' }, h('h2', {}, 'Next payments'), h('ul', { class: 'list' }, next.map(([d, x]) => h('li', { class: 'row' }, tile(d, 'calm'), h('b', { class: 'grow' }, x.name), h('span', { class: 'num' }, euro(x.price)))))) : null,
      h('section', { class: 'card stack' }, h('h2', {}, 'Most expensive first'), h('p', { class: 'hint' }, 'Everything converted to a monthly amount.'),
        h('ul', { class: 'list' }, items.map(x => { const bar = h('span', { class: 'bar' }); bar.style.width = Math.max(1, 100 * T.monthly(x) / max) + '%';
          return h('li', {}, h('button', { type: 'button', class: 'row cost', onclick: () => go('detail', x.id) }, h('b', { class: 'grow' }, x.name), h('span', { class: 'num' }, euro(T.monthly(x))), h('span', { class: 'track', 'aria-hidden': 'true' }, bar))); }))),
    ];
  },

  detail(id) {
    const x = find(id); if (!x) return PAGES.home();
    const st = T.status(x, today()), d = deadlineOf(x), sub = x.type === 'subscription', note = T.lawNote(x), out = [];
    const facts = [['Price', price(x)], x.every !== 'month' && ['Per month', euro(T.monthly(x))], sub && x.trialEnd >= today() && ['Free trial ends', fmt(x.trialEnd)],
      T.nextPayment(x, today()) && !x.cancelled && ['Next payment', fmt(T.nextPayment(x, today()))], !sub && x.start && ['Started', fmt(x.start)], !sub && x.term && ['Minimum term', plural(x.term, 'month')],
      !sub && x.notice && ['Notice period', noticeText(x)], !sub && ['After that', x.renew ? `renews for ${plural(x.renew, 'month')}` : 'no fixed term'],
      x.number && ['Number', x.number], ...x.history.map(q => [`Until ${fmt(q.until, { day: 'numeric', month: 'short', year: 'numeric' })}`, `${euro(q.price)} ${T.EVERY[q.every].label}`]),
      x.priceUp && !x.priceUp.done && [`From ${fmt(x.priceUp.from, { day: 'numeric', month: 'short', year: 'numeric' })}`, euro(x.priceUp.price)]].filter(Boolean);

    if (x.cancelled) {
      out.push(h('section', { class: 'card stack' }, h('h2', {}, T.running(x, today()) ? 'Cancelled' : 'Ended'),
        h('p', {}, `You cancelled on ${fmt(x.cancelled.on)}.${x.cancelled.end ? ` Expected end: ${fmt(x.cancelled.end)}.` : ''}`),
        h('p', {}, x.cancelled.confirmed ? 'The company confirmed it. Keep that confirmation.' : 'Wait for a written confirmation. If nothing arrives within 2 weeks, ask the company.'),
        x.cancelled.confirmed ? null : btn('Confirmation received', () => { update(id, { cancelled: { ...x.cancelled, confirmed: true } }); render(); }, 'primary'),
        btn("Undo: I didn't cancel", () => { update(id, { cancelled: null }); render(); }, 'link')));
    } else if (st.state === 'incomplete' && !d) {
      out.push(h('section', { class: 'card stack' }, h('h2', {}, 'Details missing'), h('p', {}, sub ? 'Add the next payment date to get a deadline.' : 'Add the start date and notice period to get a deadline. You find them in your contract.'), btn('Add details', () => go('form', id), 'primary')));
    } else {
      const box = h('section', { class: 'card stack' }), add = (...kids) => box.append(...kids.filter(Boolean));
      if (d) {
        const last = d.by === d.last;
        add(h('h2', {}, d.special ? 'Leave because of the price increase' : 'Cancel by'), h('div', { class: 'hero' }, tile(d.by, urgency(d.by) + ' big'), h('div', {}, h('b', {}, fmt(d.by, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })), h('span', { class: 'hint' }, inDays(d.by)))),
          h('p', {}, last ? `This is the last possible day. ${sub ? 'Cancel right now.' : 'Your cancellation must arrive today, so use the website or email, not the post.'}`
            : sub ? `The next payment of ${euro(x.price)} is on ${fmt(d.pay)}.` : `Your cancellation must arrive by ${fmt(d.last)}. The contract then ends on ${fmt(d.end)}.`),
          d.why ? h('p', {}, d.why) : null,
          !sub && !d.special ? h('p', {}, x.renew ? `If you miss it, the contract renews for ${plural(x.renew, 'month')}.` : `If you miss it, you can still leave later with a notice period of ${noticeText(x)}.`) : null);
        if (T.daysBetween(today(), d.by) >= 1) box.append(btn(x.reminder === d.last ? 'Create the reminder again' : 'Add reminder to calendar', () => remind(x, d), 'primary'));
        if (x.reminder && x.reminder !== d.last) box.append(h('p', { class: 'note' }, 'The date has changed since your last reminder. Add a new one and delete the old entry in your calendar.'));
        if (!data.tipSeen) box.append(h('p', { class: 'hint' }, "Tip: when you add it, check that it goes into a private calendar, not a work calendar. Your iPhone's default is under Settings → Apps → Calendar."));
      } else box.append(h('h2', {}, 'Cancel any time'), h('p', {}, `If your cancellation arrives today, the contract ends on ${fmt(st.end)}.`));
      if (!sub) box.append(btn('Write the cancellation', () => go('letter', id), d ? '' : 'primary'));
      else box.append(h('p', { class: 'hint' }, 'Cancel it where you signed up. If you pay through Apple: Settings → your name → Subscriptions.'));
      box.append(btn('I cancelled it', () => { const end = d ? sub ? d.last : d.end : st.end; update(id, { cancelled: { on: today(), end: end || '', confirmed: false } }); render(); toast('Marked as cancelled. Delete its reminder in your calendar.'); }));
      out.push(box);
    }
    if (note) out.push(h('p', { class: 'card note' }, note));
    out.push(h('section', { class: 'card stack' }, h('h2', {}, 'Details'), h('dl', {}, facts.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
      x.cancelled ? null : h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: x.rare, onchange: e => update(id, { rare: e.target.checked }) }), 'I rarely use this'),
      h('div', { class: 'two' }, btn('Edit', () => go('form', id)), btn('The price went up', () => go('priceup', id))),
      btn('Delete', e => sure(e.target, 'Tap again to delete', () => { data.items = data.items.filter(i => i.id !== id); save(); go('home'); }), 'link danger')));
    return out;
  },

  form(id) {
    const old = id && find(id), x = old || { type: 'contract', kind: 'phone', name: '', price: '', every: 'month', nextPay: '', start: '', ...T.preset('phone', ''), trialEnd: '', number: '' };
    const f = {}, touched = new Set(old && old.notice ? ['term', 'notice', 'unit', 'renew'] : []);
    const field = (key, label, input, hint) => { f[key] = input; input.id = 'f-' + key; input.addEventListener('input', () => touched.add(key)); return h('div', { class: 'field' }, h('label', { htmlFor: input.id }, label), input, hint && h('span', { class: 'hint' }, hint)); };
    const select = (opts, value) => h('select', {}, opts.map(([v, l]) => h('option', { value: v, selected: String(v) === String(value) }, l)));
    const months = (extra, vals, value) => select([extra, ...[...new Set([...vals, value || vals[0]])].sort((a, b) => a - b).map(v => [v, plural(v, 'month')])], value);
    const type = select([['contract', 'Contract (phone, gym, insurance …)'], ['subscription', 'Subscription (streaming, apps …)']], x.type);
    const kind = h('select'), kinds = keep => kind.replaceChildren(...Object.entries(T.KINDS).filter(([, k]) => k.type === type.value).map(([v, k]) => h('option', { value: v, selected: v === keep }, k.label)));
    kinds(x.kind);
    const err = h('p', { class: 'note', role: 'alert', hidden: true });
    const con = h('div', { class: 'stack' },
      field('start', 'Contract started on', h('input', { type: 'date', value: x.start })),
      field('term', 'Minimum term', months([0, 'None'], [1, 3, 6, 12, 18, 24, 36], x.term)),
      h('div', { class: 'two' }, field('notice', 'Notice period', h('input', { type: 'text', inputMode: 'numeric', autocomplete: 'off', value: x.notice?.n ?? '' })), field('unit', 'Unit', select([['d', 'days'], ['w', 'weeks'], ['m', 'months']], x.notice?.unit || 'm'))),
      field('renew', 'After that, it continues', months([0, 'with no fixed term'], [1, 3, 6, 12, 24], x.renew)),
      field('number', 'Customer or contract number (optional)', h('input', { type: 'text', autocomplete: 'off', maxLength: 60, value: x.number }), 'Used in the cancellation letter.'));
    const sub = h('div', { class: 'stack' }, field('trialEnd', 'Free trial ends on (optional)', h('input', { type: 'date', value: x.trialEnd })));
    const guess = h('p', { class: 'hint' });
    function sync(applyPreset) {
      const isSub = type.value === 'subscription'; con.hidden = isSub; sub.hidden = !isSub; guess.hidden = isSub;
      $('#l-pay') && ($('#l-pay').textContent = isSub ? 'Next payment on' : 'Next payment on (optional)');
      if (isSub || !applyPreset) return;
      const p = T.preset(kind.value, f.start.value);
      if (!touched.has('term')) f.term.value = p.term;
      if (!touched.has('notice') && !touched.has('unit')) { f.notice.value = p.notice.n; f.unit.value = p.notice.unit; }
      if (!touched.has('renew')) f.renew.value = p.renew;
      guess.textContent = kind.value === 'insurance' ? 'Filled in with typical values. Car insurance often has 1 month instead of 3. Check your contract.' : 'Filled in with typical values. Please check them in your contract: they decide your deadline.';
    }
    type.addEventListener('change', () => { kinds(); sync(true); }); kind.addEventListener('change', () => sync(true)); f.start.addEventListener('change', () => sync(true));
    const pay = field('nextPay', 'Next payment on', h('input', { type: 'date', value: x.nextPay })); pay.firstChild.id = 'l-pay';
    const form = h('form', { class: 'card stack', noValidate: true, onsubmit: e => {
      e.preventDefault();
      const isSub = type.value === 'subscription', name = f.name.value.trim(), amount = money(f.price.value), n = /^\d{1,3}$/.test(f.notice.value.trim()) ? +f.notice.value : null;
      const bad = !name ? 'Enter a name.' : amount === null ? 'Enter the price as a number, for example 12.99.'
        : [f.start, f.nextPay, f.trialEnd].some(i => i.value ? !T.isDate(i.value) : i.validity.badInput) ? 'One of the dates is incomplete.'
        : isSub && !f.nextPay.value && !f.trialEnd.value ? 'Enter the next payment date or the end of the free trial.'
        : !isSub && f.start.value && n === null ? 'Enter the notice period as a whole number, for example 1.' : '';
      err.textContent = bad; err.hidden = !bad;
      if (bad) { err.scrollIntoView({ block: 'center' }); return; }
      const changed = old && (old.price !== amount || old.every !== f.every.value);
      const item = clean({ items: [{ ...x, id: old?.id || uid(), type: type.value, kind: kind.value, name, price: amount, every: f.every.value, nextPay: f.nextPay.value,
        start: isSub ? '' : f.start.value, term: isSub ? 0 : +f.term.value, renew: isSub ? 0 : +f.renew.value, notice: !isSub && n !== null ? { n, unit: f.unit.value } : null,
        trialEnd: isSub ? f.trialEnd.value : '', number: isSub ? '' : f.number.value.trim(), history: changed && history$.checked ? [...x.history, { until: today(), price: old.price, every: old.every }] : x.history || [] }] }).items[0];
      data.items = old ? data.items.map(i => i.id === old.id ? item : i) : [...data.items, item];
      save(); go('detail', item.id, true);
    } });
    const history$ = h('input', { type: 'checkbox', checked: true });
    form.append(h('div', { class: 'field' }, h('label', { htmlFor: 'f-type' }, 'What is it?'), type), h('div', { class: 'field' }, h('label', { htmlFor: 'f-kind' }, 'Type'), kind),
      field('name', 'Name', h('input', { type: 'text', autocomplete: 'off', maxLength: 80, value: x.name })),
      h('div', { class: 'two' }, field('price', 'Price (€)', h('input', { type: 'text', inputMode: 'decimal', autocomplete: 'off', value: x.price })), field('every', 'You pay', select(Object.entries(T.EVERY).map(([v, e]) => [v, e.label]), x.every))),
      pay, sub, con, guess, old ? h('label', { class: 'check' }, history$, 'If the price changed, keep the old one in the details') : '', err, h('button', { class: 'primary' }, 'Save'), btn('Cancel', () => history.back(), 'link'));
    type.id = 'f-type'; kind.id = 'f-kind';
    queueMicrotask(() => sync(!old || !old.notice));
    return [form];
  },

  priceup(id) {
    const x = find(id); if (!x) return PAGES.home();
    const p = x.priceUp && !x.priceUp.done ? x.priceUp : null, input = (i, label, props) => h('div', { class: 'field' }, h('label', { htmlFor: i }, label), h('input', { id: i, autocomplete: 'off', ...props }));
    const err = h('p', { class: 'note', role: 'alert', hidden: true });
    return [h('form', { class: 'card stack', noValidate: true, onsubmit: e => {
      e.preventDefault();
      const amount = money($('#p-price').value), from = $('#p-from').value, told = $('#p-told').value;
      const bad = amount === null ? 'Enter the new price as a number.' : !T.isDate(from) ? 'Enter the day the new price starts.' : !T.isDate(told) || told > today() ? "Enter the day the notice arrived. It can't be in the future." : '';
      err.textContent = bad; err.hidden = !bad; if (bad) return;
      update(id, T.applyPriceUp({ ...x, priceUp: { price: amount, from, told, done: false } }, today())); go('detail', id, true);
      const r = T.specialRight(find(id), today());
      toast(x.cancelled ? 'Saved.' : r ? 'You may be able to leave early. See the date below.' : 'Saved. There is no general right to leave early here, but check your contract and the letter.');
    } }, h('h2', {}, x.name), h('p', {}, `You pay ${price(x)}. For phone, internet, electricity and insurance, a price increase often lets you leave early.`),
      input('p-price', 'New price (€)', { type: 'text', inputMode: 'decimal', value: p ? p.price : '' }), input('p-from', 'New price starts on', { type: 'date', value: p ? p.from : '' }), input('p-told', 'The notice arrived on', { type: 'date', value: p ? p.told : today() }),
      err, h('button', { class: 'primary' }, 'Save'), btn('Cancel', () => history.back(), 'link'))];
  },

  letter(id) {
    const x = find(id); if (!x) return PAGES.home();
    const d = deadlineOf(x), st = T.status(x, today()), special = d?.special ? x.priceUp.from : null, end = d ? d.end : st.end || '';
    const german = h('div', { class: 'letter', lang: 'de' }), english = h('div', { class: 'letter hint' });
    const make = () => Letter.build({ me: data.me, to: { provider: to.value.trim() || x.name, contract: x.name, number: x.number }, end, special, today: today() });
    const draw = () => { const l = make(); german.replaceChildren(...l.rows.map(r => h('p', {}, r[0]))); english.replaceChildren(...l.rows.filter(r => r[1]).map(r => h('p', {}, r[1]))); };
    const to = h('input', { type: 'text', id: 'l-to', autocomplete: 'off', value: x.name, oninput: draw });
    const name = h('input', { type: 'text', id: 'l-name', autocomplete: 'name', value: data.me.name, oninput: () => { data.me.name = name.value; save(); draw(); } });
    const address = h('textarea', { id: 'l-address', rows: 2, autocomplete: 'street-address', value: data.me.address, oninput: () => { data.me.address = address.value; save(); draw(); } });
    draw();
    return [h('section', { class: 'card stack noprint' }, h('h2', {}, 'Your details'), h('div', { class: 'field' }, h('label', { htmlFor: 'l-to' }, 'Company'), to), h('div', { class: 'field' }, h('label', { htmlFor: 'l-name' }, 'Your name'), name), h('div', { class: 'field' }, h('label', { htmlFor: 'l-address' }, 'Your address'), address), h('p', { class: 'hint' }, 'Saved on this device only.')),
      h('section', { class: 'card stack' }, h('h2', { class: 'noprint' }, 'Letter in German'), german,
        h('div', { class: 'stack noprint' }, btn('Copy', async () => { try { await navigator.clipboard.writeText(make().text); toast('Copied.'); } catch { toast("Couldn't copy. Select the text and copy it by hand."); } }, 'primary'),
          h('div', { class: 'two' }, btn('Open in email', () => { const l = make(); location.href = `mailto:?subject=${encodeURIComponent(l.subject)}&body=${encodeURIComponent(l.text.replace(/\n/g, '\r\n'))}`; }), btn('Print', () => print())))),
      h('details', { class: 'card noprint' }, h('summary', {}, 'What it says in English'), english),
      h('section', { class: 'card stack noprint' }, h('h2', {}, 'How to send it'), h('p', {}, "Many companies must offer a cancellation button on their website, called “Verträge hier kündigen”. It's the quickest way, and you get a confirmation at once. Insurance companies don't have to offer it."), h('p', {}, 'For contracts signed since October 2016, email is usually enough too. By post, use registered mail (Einwurf-Einschreiben) and keep the receipt.'), btn('Back', () => history.back(), 'link'))];
  },

  more() {
    const file = h('input', { type: 'file', id: 'import', accept: 'application/json,.json', class: 'sr', onchange: async () => {
      const chosen = file.files[0]; file.value = ''; if (!chosen) return;
      try {
        if (chosen.size > 2e6) throw new Error('size');
        const raw = JSON.parse(await chosen.text()), got = clean(raw);
        if (raw?.app !== 'contract-reminder' || !got.items.length) throw new Error('content');
        go('import'); pending = { got, skipped: raw.items.length - got.items.length }; render();
      } catch { toast("This file can't be imported. Choose a file that was exported from this app."); }
    } });
    return [
      h('section', { class: 'card stack' }, h('h2', {}, 'Backup'), h('p', {}, 'Your list is stored only on this device. Export it now and then: without a backup, a lost phone means a lost list.'),
        h('p', { class: 'hint' }, 'The file contains everything you entered, unencrypted. Keep it somewhere private.'),
        data.items.length ? btn('Export', exportAll, 'primary') : null, h('label', { class: 'button', htmlFor: 'import' }, 'Import'), file),
      h('section', { class: 'card stack' }, h('h2', {}, 'How it works'), h('p', {}, 'The dates come from the German rules for notice periods and from what you enter. Your contract always decides, so check the notice period there.'),
        h('p', {}, 'What counts is the day your cancellation arrives, not the day you send it. That is why the app suggests a week earlier.'),
        h('p', {}, "Reminders are normal calendar entries. The app can't change or delete them later."), h('p', {}, 'This app gives general information, not legal advice. For free first information on consumer rights, see verbraucherzentrale.de.')),
      data.items.length ? h('section', { class: 'card stack' }, h('h2', {}, 'Delete'), btn(demo ? 'Close the example' : 'Delete everything', e => demo ? leaveDemo() : sure(e.target, 'Tap again to delete everything', () => { data = empty(); save(); go('home'); }), 'danger')) : null,
      h('p', { class: 'hint center' }, 'Version ' + VERSION)];
  },

  import() {
    if (!pending) return PAGES.more();
    const { got, skipped } = pending, same = (a, b) => a.id === b.id || (a.type === b.type && a.name.toLowerCase() === b.name.toLowerCase());
    const have = demo ? [] : data.items, fresh = got.items.filter(x => !have.some(y => same(x, y)));
    const finish = items => { const me = demo || !data.me.name ? got.me : data.me; demo = false; data = { ...data, items, me }; pending = null; save(); go('home', null, true); toast('Imported.'); };
    return [h('section', { class: 'card stack' }, h('h2', {}, `This file contains ${plural(got.items.length, 'entry').replace('entrys', 'entries')}`),
      h('ul', { class: 'list' }, got.items.map(x => h('li', { class: 'row' }, h('span', { class: 'grow' }, h('b', {}, x.name), h('span', { class: 'hint' }, price(x))), fresh.includes(x) ? null : h('span', { class: 'tag' }, 'Already there')))),
      skipped > 0 ? h('p', { class: 'note' }, `${skipped} more couldn't be read and will be left out.`) : null,
      fresh.length ? btn(have.length ? `Add ${fresh.length} new` : 'Import', () => finish([...have, ...fresh]), 'primary') : h('p', {}, 'Everything in this file is already in your list.'),
      have.length ? btn('Replace my whole list', e => sure(e.target, 'Tap again to replace everything', () => finish(got.items)), 'danger') : null, btn('Cancel', () => { pending = null; history.back(); }, 'link'))];
  },
};
let pending = null;
const TITLES = { home: 'Contracts & Subscriptions', costs: 'Costs', more: 'Backup & info', form: id => id ? 'Edit' : 'Add', detail: id => find(id)?.name || '', priceup: 'The price went up', letter: 'Cancellation letter', import: 'Import' };

function money(text) { // "12,99", "12.99", "1.234,50"
  let s = String(text).replace(/[\s€]/g, '');
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const i = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  if (i >= 0) s = s.slice(0, i).replace(/[.,]/g, '') + '.' + s.slice(i + 1);
  const v = Number(s); return Number.isFinite(v) && v <= 1e5 ? Math.round(v * 100) / 100 : null;
}
function remind(x, d) {
  const [y, m, day] = d.by.split('-').map(Number), start = new Date(y, m - 1, day, 9), sub = x.type === 'subscription', left = T.daysBetween(today(), d.by);
  const alerts = (sub ? [3, 0] : [30, 7, 0]).filter(n => n < left || n === 0).map(n => n * 1440);
  const notes = sub ? `Next payment: ${euro(x.price)} on ${fmt(d.pay)}.` : `Your cancellation must arrive by ${fmt(d.last)}. The contract then ends on ${fmt(d.end)}.\nThe letter is in your Contracts app.`;
  saveFile(new File([Calendar.build({ uid: `${x.id}-${d.last}@contract-reminder`, title: `Cancel ${x.name}`, notes, start, alerts })], 'reminder.ics', { type: 'text/calendar' }));
  data.tipSeen = true; update(x.id, { reminder: d.last }); render();
}
async function exportAll() {
  const file = new File([JSON.stringify({ app: 'contract-reminder', exported: today(), ...data }, null, 1)], `contracts-backup-${today()}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') saveFile(file); }
  } else saveFile(file);
}
function leaveDemo() { demo = false; data = empty(); try { const raw = localStorage.getItem(KEY); if (raw) data = clean(JSON.parse(raw)); } catch { /* nothing saved */ } go('home'); }

function go(page, id = null, replace = false) {
  view = { page, id };
  history[replace ? 'replaceState' : 'pushState'](view, '');
  render(); scrollTo(0, 0); $('#title').focus({ preventScroll: true });
}
function render() {
  const t = TITLES[view.page];
  data.items = data.items.map(x => T.applyPriceUp(x, today()));
  $('#title').textContent = typeof t === 'function' ? t(view.id) : t;
  $('#view').replaceChildren(...PAGES[view.page](view.id).filter(Boolean));
  $('#demo').hidden = !demo; $('#blocked').hidden = !blocked;
  for (const b of document.querySelectorAll('[data-page]')) b.setAttribute('aria-current', b.dataset.page === view.page ? 'page' : 'false');
}
addEventListener('popstate', e => { view = e.state && PAGES[e.state.page] ? e.state : { page: 'home' }; render(); scrollTo(0, 0); });
document.querySelector('nav').addEventListener('click', e => { const b = e.target.closest('[data-page]'); if (b) go(b.dataset.page); });
$('#demoEnd').addEventListener('click', leaveDemo);
let shownDay = today();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && shownDay !== today()) { shownDay = today(); if (!['form', 'priceup', 'letter'].includes(view.page)) render(); } });
history.replaceState(view, ''); render();

if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js').then(reg => {
    const offer = () => { if (reg.waiting && navigator.serviceWorker.controller) $('#update').hidden = false; };
    offer(); reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', offer));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    $('#updateBtn').addEventListener('click', () => reg.waiting?.postMessage('skipWaiting'));
  }).catch(() => {});
  let done = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done) { done = true; location.reload(); } });
}
