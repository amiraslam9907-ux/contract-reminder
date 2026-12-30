// Dates, deadlines and costs. No page code here, so it can be tested on its own.
// All dates are 'YYYY-MM-DD' strings; comparing them as text gives the right order.
'use strict';
const Terms = (() => {
  const DAY = 86400000, pad = n => String(n).padStart(2, '0');
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const parts = d => d.split('-').map(Number);
  const isDate = d => /^\d{4}-\d\d-\d\d$/.test(d || '') && !Number.isNaN(Date.parse(d)) && iso(Date.parse(d)) === d;
  const addDays = (d, n) => iso(Date.parse(d) + n * DAY);
  const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
  const monthDays = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  function shift(d, n) { // -> year, month, wanted day, days in that month
    const [y, m, day] = parts(d), k = y * 12 + m - 1 + n, yy = Math.floor(k / 12), mm = k % 12 + 1;
    return [yy, mm, day, monthDays(yy, mm)];
  }
  function addMonths(d, n) { // 31 January + 1 month = 28 February (BGB 188 III)
    const [y, m, day, max] = shift(d, n);
    return `${y}-${pad(m)}-${pad(Math.min(day, max))}`;
  }
  function lastDay(start, months) { // last day of a period that includes its first day (BGB 187 II, 188 II-III)
    const [y, m, day, max] = shift(start, months), first = `${y}-${pad(m)}-`;
    return day > max ? first + pad(max) : addDays(first + pad(day), -1);
  }
  const addNotice = (d, n) => n.unit === 'm' ? addMonths(d, n.n) : addDays(d, n.n * (n.unit === 'w' ? 7 : 1));
  function latestArrival(end, notice) { // last day a cancellation may arrive so that the full notice fits before `end`
    if (notice.unit !== 'm') return addDays(end, -notice.n * (notice.unit === 'w' ? 7 : 1));
    let d = addMonths(end, -notice.n);
    while (addMonths(addDays(d, 1), notice.n) <= end) d = addDays(d, 1);
    return d;
  }

  const EVERY = { // how often you pay -> months or days until the next payment, and payments per year
    week: { label: 'every week', days: 7, year: 52 }, weeks4: { label: 'every 4 weeks', days: 28, year: 13 },
    month: { label: 'every month', months: 1, year: 12 }, quarter: { label: 'every 3 months', months: 3, year: 4 },
    half: { label: 'every 6 months', months: 6, year: 2 }, year: { label: 'every year', months: 12, year: 1 },
  };
  const yearly = x => x.price * EVERY[x.every].year;
  const monthly = x => yearly(x) / 12;
  function nextPayment(x, today) {
    if (!isDate(x.nextPay)) return null;
    const e = EVERY[x.every];
    if (x.nextPay >= today) return x.nextPay;
    if (e.days) return addDays(x.nextPay, Math.ceil(daysBetween(x.nextPay, today) / e.days) * e.days);
    for (let k = 1; ; k++) { const d = addMonths(x.nextPay, k * e.months); if (d >= today) return d; } // from the first date, so the 31st stays the 31st
  }

  // Typical rules. They only fill in the form: the user's own contract decides.
  const KINDS = {
    phone: { label: 'Phone', type: 'contract', term: 24, notice: { n: 1, unit: 'm' }, renew: 0 },
    internet: { label: 'Internet', type: 'contract', term: 24, notice: { n: 1, unit: 'm' }, renew: 0 },
    gym: { label: 'Gym', type: 'contract', term: 12, notice: { n: 1, unit: 'm' }, renew: 0, old: { n: 3, unit: 'm' } },
    electricity: { label: 'Electricity or gas', type: 'contract', term: 12, notice: { n: 1, unit: 'm' }, renew: 0, old: { n: 3, unit: 'm' } },
    basic: { label: 'Basic electricity supply (Grundversorgung)', type: 'contract', term: 0, notice: { n: 2, unit: 'w' }, renew: 0 },
    insurance: { label: 'Insurance', type: 'contract', term: 12, notice: { n: 3, unit: 'm' }, renew: 12 },
    contract: { label: 'Other contract', type: 'contract', term: 12, notice: { n: 1, unit: 'm' }, renew: 0, old: { n: 3, unit: 'm' } },
    streaming: { label: 'Video or music', type: 'subscription' }, software: { label: 'App or software', type: 'subscription' },
    news: { label: 'News or magazine', type: 'subscription' }, subscription: { label: 'Other subscription', type: 'subscription' },
  };
  const NEW_LAW = '2022-03-01';
  function preset(kind, start) {
    const k = KINDS[kind];
    if (k.old && isDate(start) && start < NEW_LAW) return { term: k.term, notice: k.old, renew: 12 };
    return { term: k.term, notice: k.notice, renew: k.renew };
  }
  function lawNote(x) {
    if (x.type !== 'contract') return '';
    const longer = x.notice && addNotice('2025-01-01', x.notice) > '2025-02-01';
    if (x.kind === 'phone' || x.kind === 'internet')
      return longer || x.renew ? "By law, you can leave a phone or internet contract at any time after the minimum term, with 1 month's notice. The dates here follow what you entered, which is the safer choice." : '';
    if (['gym', 'electricity', 'contract'].includes(x.kind) && isDate(x.start) && (longer || x.renew))
      return x.start < NEW_LAW ? 'Contracts signed before 1 March 2022 can still have a long notice period and renew for up to a year. Check your contract.'
        : "For most contracts signed since 1 March 2022, notice can't be longer than 1 month, and after the minimum term you can leave at any time. The dates here follow what you entered, which is the safer choice.";
    return '';
  }

  /* What can be done about this contract today?
     incomplete: details are missing
     deadline:   { last: latest day the cancellation may arrive, end: contract ends then }
     anytime:    { end: end date if the cancellation arrives today }                       */
  function status(x, today) {
    if (x.type === 'subscription') {
      const trial = isDate(x.trialEnd) && x.trialEnd >= today;
      const pay = trial ? x.trialEnd : nextPayment(x, today);
      if (!pay) return { state: 'incomplete' };
      if (pay === today) { // too late for today's payment: look at the next one
        const next = nextPayment({ ...x, nextPay: trial && !isDate(x.nextPay) ? x.trialEnd : isDate(x.nextPay) ? x.nextPay : pay }, addDays(today, 1));
        return { state: 'deadline', last: addDays(next, -1), end: next, pay: next, trial: false };
      }
      return { state: 'deadline', last: addDays(pay, -1), end: pay, pay, trial };
    }
    if (!isDate(x.start) || !x.notice || !(x.notice.n >= 0)) return { state: 'incomplete' };
    const first = x.term > 0 ? lastDay(x.start, x.term) : null;
    const open = () => {
      const from = today < x.start ? x.start : today, end = addNotice(from, x.notice);
      return { state: 'anytime', end: first && end < first ? first : end };
    };
    if (first) {
      const last = latestArrival(first, x.notice);
      if (last >= today) return { state: 'deadline', last, end: first, first: true };
    }
    if (!x.renew) return open();
    for (let k = 1; ; k++) {
      const end = lastDay(x.start, (x.term || 0) + k * x.renew), last = latestArrival(end, x.notice);
      if (last >= today) return { state: 'deadline', last, end, first: false };
    }
  }

  // The right to leave early after a price increase. told: day you received the notice, from: day the new price starts.
  function specialRight(x, today) {
    const p = x.priceUp;
    if (!p || !isDate(p.from) || !isDate(p.told)) return null;
    const r = { electricity: { last: addDays(p.from, -1), end: addDays(p.from, -1), why: 'You can leave without notice when the new price starts (EnWG § 41).' },
      insurance: { last: addMonths(p.told, 1), end: null, why: 'You have 1 month after the notice arrives, if your cover stays the same (VVG § 40).' },
      phone: { last: addMonths(p.told, 3), end: null, why: 'You have 3 months after the notice arrives, unless the change only benefits you or is required by law (TKG § 57).' } };
    r.internet = r.phone; r.basic = r.electricity;
    const hit = r[x.kind];
    if (!hit || hit.last < today) return null;
    const end = hit.end || (p.from > today ? addDays(p.from, -1) : today);
    return { ...hit, end };
  }

  // Suggested day: a week before the last one (2 days for subscriptions), because the arrival counts, not the sending.
  function suggested(x, last, today) {
    const d = addDays(last, x.type === 'subscription' ? -1 : -7);
    return d < today ? today : d;
  }

  const running = (x, today) => !(x.cancelled && isDate(x.cancelled.end) && x.cancelled.end < today);
  const inTrial = (x, today) => x.type === 'subscription' && isDate(x.trialEnd) && x.trialEnd > today;
  function applyPriceUp(x, today) { // the new price counts from its start day
    if (!x.priceUp || x.priceUp.done || x.priceUp.from > today) return x;
    return { ...x, price: x.priceUp.price, history: [...(x.history || []), { until: x.priceUp.from, price: x.price, every: x.every }], priceUp: { ...x.priceUp, done: true } };
  }

  return { isDate, addDays, addMonths, lastDay, latestArrival, daysBetween, EVERY, KINDS, yearly, monthly, nextPayment, preset, lawNote, status, specialRight, suggested, running, inTrial, applyPriceUp };
})();
