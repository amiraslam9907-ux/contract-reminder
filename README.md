# Contracts & Subscriptions

Keeps track of German contracts and subscriptions: when to cancel, what they cost, and the letter to send. It can be installed on a phone, works offline and has no server: everything you enter stays on your device.

Tap **Look around with example data** to try it without entering anything.

## What it does
- **Deadlines:** works out the last day a cancellation may arrive and suggests cancelling a week earlier.
- **Calendar reminders:** creates a normal calendar entry with alerts, so the phone reminds you even if you never open the app.
- **Costs:** converts weekly, monthly and yearly payments to one monthly total and shows the next payments.
- **Cancellation letter:** in German, with an English translation.
- **Price increases:** shows when an increase may let you leave early.
- **Backup:** export and import as a file.

## The rules behind it
| Contract | Rule | Source |
|---|---|---|
| Phone, internet | After the minimum term: any time, 1 month's notice | TKG § 56 |
| Gym, electricity and similar, signed since 1 March 2022 | At most 1 month's notice, no new fixed term | BGB § 309 No. 9 |
| Basic electricity supply | 2 weeks' notice | StromGVV § 20 |
| Insurance | 1 to 3 months' notice to the end of the insurance year | VVG § 11 |
| Counting periods, month ends | | BGB §§ 187, 188 |
| The arrival counts, not the sending | | BGB § 130 |

These only fill in typical values. The user's own contract decides. General information, not legal advice.

## Code
Plain HTML, CSS and JavaScript without a build step.
- `terms.js`: dates, deadlines and costs, separate from the page
- `calendar.js`: calendar entries (RFC 5545), `letter.js`: the letter, `app.js`: the pages
- `tests/`: open `tests/index.html` in a browser to run them. The deadlines were also compared with a separate brute-force calculation on more than 5,000 random contracts.
- `sw.js`: offline use and updates. Change `VERSION` here **and** in `app.js` for every release.

Built with AI assistance.
