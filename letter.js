// The German cancellation letter with an English translation, paragraph by paragraph.
'use strict';
const Letter = (() => {
  const de = d => d.split('-').reverse().join('.');
  const en = d => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(Date.parse(d));
  // me: { name, address }, to: { provider, contract, number }, end: date or '', special: price increase date or null
  function build({ me, to, end, special, today }) {
    const number = to.number ? [`Kunden- oder Vertragsnummer: ${to.number}`, `Customer or contract number: ${to.number}`] : null;
    const rows = [
      [[me.name || '[Your name]', me.address || '[Your address]'].join('\n'), 'Your name and address'],
      [`An: ${to.provider}`, `To: ${to.provider}`],
      [de(today), en(today)],
      special ? [`Sonderkündigung wegen Preiserhöhung: ${to.contract}`, `Special cancellation because of a price increase: ${to.contract}`]
        : [`Kündigung: ${to.contract}`, `Cancellation: ${to.contract}`],
      number,
      ['Sehr geehrte Damen und Herren,', 'Dear Sir or Madam,'],
      special ? [`Sie haben mir eine Preiserhöhung zum ${de(special)} mitgeteilt. Deshalb kündige ich den oben genannten Vertrag außerordentlich zum ${de(end)}, hilfsweise ordentlich zum nächstmöglichen Zeitpunkt.`,
        `You told me about a price increase from ${en(special)}. I therefore cancel the contract named above exceptionally as of ${en(end)}, or otherwise regularly as of the next possible date.`]
        : [`hiermit kündige ich den oben genannten Vertrag fristgerecht zum ${end ? `${de(end)}, hilfsweise zum ` : ''}nächstmöglichen Zeitpunkt.`,
          `I hereby cancel the contract named above, observing the notice period, as of ${end ? `${en(end)}, or otherwise as of ` : ''}the next possible date.`],
      ['Eine erteilte Einzugsermächtigung (SEPA-Lastschriftmandat) widerrufe ich zum Vertragsende.', 'I revoke any direct debit permission (SEPA mandate) as of the end of the contract.'],
      ['Bitte bestätigen Sie mir den Eingang dieser Kündigung und das Datum des Vertragsendes schriftlich, gern per E-Mail.', 'Please confirm in writing that you received this cancellation and the date the contract ends, by email if you like.'],
      ['Mit freundlichen Grüßen', 'Kind regards'],
      [me.name || '[Your name]', ''],
    ].filter(Boolean);
    return { rows, subject: rows[3][0], text: rows.map(r => r[0]).join('\n\n') };
  }
  return { build };
})();
