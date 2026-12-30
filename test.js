'use strict';
const $ = s => document.querySelector(s);
const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
$('#mode').textContent = standalone ? 'Opened from the Home Screen icon: good, please test here.' : 'Opened in the browser. Add this page to your Home Screen and test it from the icon.';
function entry(name) {
  const start = new Date(Math.ceil(Date.now() / 60000) * 60000 + 10 * 60000);
  const text = Calendar.build({ uid: crypto.randomUUID() + '@contract-reminder', title: `Test ${name}: cancel gym, für März`, notes: 'This is only a test.\nYou can delete it.', start, alerts: [5, 0] });
  return new File([text], 'reminder.ics', { type: 'text/calendar' });
}
const say = t => { $('#out').textContent = t; };
$('#a').addEventListener('click', async () => {
  const files = [entry('A')];
  if (!navigator.canShare?.({ files })) { say('Test A: this device can\'t share calendar files.'); return; }
  try { await navigator.share({ files }); say('Test A: sharing finished.'); }
  catch (e) { say(`Test A: ${e.name === 'AbortError' ? 'closed without choosing.' : 'failed (' + e.name + ').'}`); }
});
function link(name, download) {
  const url = URL.createObjectURL(entry(name)), a = document.createElement('a');
  a.href = url; if (download) a.download = 'reminder.ics';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  say(`Test ${name}: file sent to the phone.`);
}
$('#b').addEventListener('click', () => link('B', false));
$('#c').addEventListener('click', () => link('C', true));
