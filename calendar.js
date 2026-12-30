// Builds a calendar entry (iCalendar, RFC 5545) with alerts.
'use strict';
const Calendar = (() => {
  const esc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const stamp = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  function fold(line) { // at most 75 bytes per line; continuation lines start with a space
    const bytes = c => new TextEncoder().encode(c).length;
    let out = '', size = 0;
    for (const c of line) {
      if (size + bytes(c) > 75) { out += '\r\n '; size = 1; }
      out += c; size += bytes(c);
    }
    return out;
  }
  // alerts: minutes before the start
  function build({ uid, title, notes = '', start, minutes = 15, alerts = [] }) {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Contract Reminder//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT', 'UID:' + uid, 'DTSTAMP:' + stamp(new Date()), 'DTSTART:' + stamp(start), 'DTEND:' + stamp(new Date(+start + minutes * 60000)),
      'SUMMARY:' + esc(title), 'DESCRIPTION:' + esc(notes), 'TRANSP:TRANSPARENT'];
    for (const m of alerts) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(title), `TRIGGER:-PT${m}M`, 'END:VALARM');
    lines.push('END:VEVENT', 'END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }
  return { build };
})();
