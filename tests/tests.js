'use strict';
const T = Terms;
const c = (o = {}) => ({ type: 'contract', kind: 'gym', price: 30, every: 'month', start: '2026-01-15', term: 12, notice: { n: 1, unit: 'm' }, renew: 0, ...o });
const s = (o = {}) => ({ type: 'subscription', kind: 'streaming', price: 12, every: 'month', nextPay: '2026-01-31', ...o });
const pick = (x, ...k) => k.map(i => x?.[i]).join(' ');
const CASES = [
  ['12 months from 15 January end on 14 January', T.lastDay('2026-01-15', 12), '2027-01-14'],
  ['12 months from 1 March end on 29 February in a leap year', T.lastDay('2027-03-01', 12), '2028-02-29'],
  ['1 month from 31 January ends on 28 February', T.lastDay('2026-01-31', 1), '2026-02-28'],
  ['24 months from 29 February end on 28 February', T.lastDay('2024-02-29', 24), '2026-02-28'],
  ['1 month notice to 30 April: arrives by 31 March', T.latestArrival('2026-04-30', { n: 1, unit: 'm' }), '2026-03-31'],
  ['1 month notice to 31 March: arrives by 28 February', T.latestArrival('2026-03-31', { n: 1, unit: 'm' }), '2026-02-28'],
  ['1 month notice to 28 February: arrives by 31 January', T.latestArrival('2026-02-28', { n: 1, unit: 'm' }), '2026-01-31'],
  ['3 months notice to 31 December: arrives by 30 September', T.latestArrival('2026-12-31', { n: 3, unit: 'm' }), '2026-09-30'],
  ['2 weeks notice', T.latestArrival('2026-05-31', { n: 2, unit: 'w' }), '2026-05-17'],
  ['Gym in its first term', pick(T.status(c(), '2026-06-01'), 'state', 'last', 'end'), 'deadline 2026-12-14 2027-01-14'],
  ['Last day still counts', pick(T.status(c(), '2026-12-14'), 'state', 'last'), 'deadline 2026-12-14'],
  ['One day late: leaves a month after arrival', pick(T.status(c(), '2026-12-15'), 'state', 'end'), 'anytime 2027-01-15'],
  ['After the term: any time', pick(T.status(c(), '2027-05-31'), 'state', 'end'), 'anytime 2027-06-30'],
  ['Short notice never ends before the minimum term', pick(T.status(c({ notice: { n: 0, unit: 'd' } }), '2027-01-14'), 'state', 'end'), 'deadline 2027-01-14'],
  ['Old gym contract renews for a year', pick(T.status(c({ start: '2020-04-01', notice: { n: 3, unit: 'm' }, renew: 12 }), '2027-01-01'), 'state', 'last', 'end'), 'deadline 2027-12-31 2028-03-31'],
  ['Insurance, calendar year, 3 months', pick(T.status(c({ kind: 'insurance', start: '2023-01-01', notice: { n: 3, unit: 'm' }, renew: 12 }), '2026-10-01'), 'last', 'end'), '2027-09-30 2027-12-31'],
  ['Basic supply: 2 weeks at any time', pick(T.status(c({ term: 0, notice: { n: 2, unit: 'w' } }), '2026-06-01'), 'state', 'end'), 'anytime 2026-06-15'],
  ['Missing start date', T.status(c({ start: '' }), '2026-06-01').state, 'incomplete'],
  ['Payment on the 31st moves to 28 February', T.nextPayment(s(), '2026-02-01'), '2026-02-28'],
  ['... and back to 31 March', T.nextPayment(s(), '2026-03-01'), '2026-03-31'],
  ['Every 4 weeks', T.nextPayment(s({ every: 'weeks4', nextPay: '2026-01-01' }), '2026-02-01'), '2026-02-26'],
  ['Subscription: cancel the day before payment', pick(T.status(s(), '2026-02-01'), 'last', 'pay'), '2026-02-27 2026-02-28'],
  ['Payment is today: look at the next one', pick(T.status(s(), '2026-02-28'), 'last', 'pay'), '2026-03-30 2026-03-31'],
  ['Free trial', pick(T.status(s({ nextPay: '', trialEnd: '2026-02-10' }), '2026-02-01'), 'last', 'trial'), '2026-02-09 true'],
  ['Yearly price per month', T.monthly(s({ price: 60, every: 'year' })), 5],
  ['4-weekly price per year', T.yearly(s({ price: 10, every: 'weeks4' })), 130],
  ['New gym contract: 1 month, open', JSON.stringify(T.preset('gym', '2023-01-01')), '{"term":12,"notice":{"n":1,"unit":"m"},"renew":0}'],
  ['Old gym contract: 3 months, 1 year', JSON.stringify(T.preset('gym', '2021-01-01')), '{"term":12,"notice":{"n":3,"unit":"m"},"renew":12}'],
  ['Legal note for a long notice period', T.lawNote(c({ notice: { n: 3, unit: 'm' } })).includes("can't be longer than 1 month"), true],
  ['No note for a usual contract', T.lawNote(c()), ''],
  ['Electricity price increase', pick(T.specialRight(c({ kind: 'electricity', priceUp: { from: '2026-07-01', told: '2026-05-20', price: 40 } }), '2026-06-01'), 'last', 'end'), '2026-06-30 2026-06-30'],
  ['Insurance price increase: 1 month', pick(T.specialRight(c({ kind: 'insurance', priceUp: { from: '2027-01-01', told: '2026-11-10', price: 40 } }), '2026-12-01'), 'last', 'end'), '2026-12-10 2026-12-31'],
  ['Insurance price increase: too late', T.specialRight(c({ kind: 'insurance', priceUp: { from: '2027-01-01', told: '2026-11-10', price: 40 } }), '2026-12-11'), null],
  ['Gym: no general right after a price increase', T.specialRight(c({ priceUp: { from: '2027-01-01', told: '2026-11-10', price: 40 } }), '2026-12-01'), null],
  ['New price counts from its first day', pick(T.applyPriceUp(c({ priceUp: { from: '2026-07-01', told: '2026-05-20', price: 40 } }), '2026-07-01'), 'price'), '40'],
  ['... and not before', pick(T.applyPriceUp(c({ priceUp: { from: '2026-07-01', told: '2026-05-20', price: 40 } }), '2026-06-30'), 'price'), '30'],
  ['Suggested day: a week early', T.suggested(c(), '2026-12-14', '2026-06-01'), '2026-12-07'],
  ['Suggested day is never in the past', T.suggested(c(), '2026-12-14', '2026-12-12'), '2026-12-12'],
  ['30 February is not a date', T.isDate('2026-02-30'), false],
];
const failed = CASES.filter(([, got, want]) => got !== want);
document.querySelector('#sum').textContent = failed.length ? `${failed.length} of ${CASES.length} FAILED` : `All ${CASES.length} passed`;
for (const [name, got, want] of CASES) {
  const li = document.createElement('li');
  li.textContent = got === want ? `ok: ${name}` : `FAILED: ${name}: got ${got}, expected ${want}`;
  document.querySelector('#list').append(li);
}
