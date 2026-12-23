# Expense tracker

A personal expense tracker for the phone, in a single HTML file with no build step.

- **Home**: what is left of this month's budget, and recent expenses
- **Add**: keypad, category, UPI, card or cash, note and date
- **History**: every expense by day, with search and filters
- **Analyse**: months and years compared, budgets by category, biggest expenses
- **Invest**: investments by type, such as stocks and mutual funds, kept apart from spending and budgets
- **Fixed expenses**: a list of fixed income and outgoings, with amounts that can differ each month, and what is left. It is only a list and never adds expenses. An optional password hides its amounts
- **Analyse > Fixed**: charts of the fixed expenses by month and by entry, and what changed since the month before
- **Add from your bank**: finds payment alerts in Gmail, or reads a pasted bank SMS, and lists them for approval before anything is saved
- **Records**: budgets, investment types, categories, repeating payments, saved copies and a CSV export

## Running it

`index.html` is written to run as a Claude artifact. Publish it as one and declare these capabilities:

```json
{
  "db": {},
  "user": {},
  "downloads": {},
  "ui": { "claims": "all" },
  "mcp": { "servers": [{ "server": "Gmail", "tools": ["search_threads", "get_thread"] }] }
}
```

Gmail is only read when the viewer taps Find payments and allows it. Without it, pasting an SMS still works.

Opened directly in a browser, the page loads but cannot store records, because it saves through the artifact's database.

## Offline app

`docs/` is the same tracker as a Home Screen app that opens, saves and shows every record with no internet, then syncs. It keeps records in the owner's own Firebase project instead of a Claude artifact. Finding payments in Gmail is not available there; pasting an SMS is.

- `offline/build.mjs` builds `docs/` from `index.html`: `cd offline && npm install && npm run build`. Do not edit `docs/` by hand
- `offline/cloud.js` signs in and stores records in Firestore, with a full copy on the device
- `offline/sw.js` keeps the app's files on the device
- `offline/firebase-config.json` identifies the Firebase project. It is not a secret; `offline/firestore.rules` decides who can read, and allows one user id only

GitHub Pages serves it from the `docs` folder of `main`.

## Bridge to Claude

`bridge/` is a small Cloudflare Worker that lets Claude read the offline app's records and add to them, as a custom connector at `https://<worker address>/mcp`.

- The owner signs in once on the bridge's own page. It acts as that person, so `offline/firestore.rules` still decides everything. There is no administrator key
- Claude can read totals, expenses, investments and budgets, and add new entries. It cannot change or delete anything, and never sees the fixed expenses
- Bank payments get the same ids as in the app, so one added in both places is stored once
- Only `claude.ai` and `claude.com` can be connected. Tokens are kept as hashes and the sign-in is encrypted

Cloudflare deploys it from `main` with the root directory set to `bridge`. `bridge/test/e2e.js` checks it against the Firebase emulators and `wrangler dev`.

## How records are stored

Records are kept under `data/users/<viewer id>/`, private to each viewer, in the artifact's database or in Firestore. No records are in this repository.

- `m-YYYY-MM`: one document per month, `{ "items": { "<id>": { a, c, p, n, d, t, x, i } } }`

  | Field | Meaning |
  | --- | --- |
  | `a` | Amount in hundredths of the currency (paise for rupees) |
  | `c` | Category id, or investment type id when `i` is `1` |
  | `p` | Payment method |
  | `n` | Note |
  | `d` | Date, `YYYY-MM-DD` |
  | `t` | Time created, in milliseconds |
  | `x` | `1` if deleted |
  | `i` | `1` if an investment |

  Ids starting `g-` come from bank alerts and are the same each time a payment is read, so it is never added twice.

- `settings`: categories and budgets, investment types, currency, repeating payments, the fixed expenses list, and the date of the last saved copy

  Each entry in `fixed` is `{ id, o, n, a, day, from, end, h, m }`: `o` is `1` for money out, `a` is the amount from the first month, `h` holds amounts that apply from a month onwards, and `m` holds amounts for one month only.

  `lock` is `{ s, h }`, a salt and a PBKDF2 hash of the password for fixed expenses. The password itself is never stored. It hides the amounts on screen and does not encrypt the records, and saved copies still contain them.

Changes wait in the browser's local storage until the database confirms them. Keep these names when changing the code, or convert the saved data.
