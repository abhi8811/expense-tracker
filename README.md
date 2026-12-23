# Expense tracker

A personal expense tracker for the phone, in a single HTML file with no build step.

- **Home**: what is left of this month's budget, and recent expenses
- **Add**: keypad, category, UPI, card or cash, note and date
- **History**: every expense by day, with search and filters
- **Analyse**: months and years compared, budgets by category, biggest expenses
- **Records**: budgets, categories, repeating expenses, saved copies and a CSV export

## Running it

`index.html` is written to run as a Claude artifact. Publish it as one and declare these capabilities:

```json
{ "db": {}, "user": {}, "downloads": true, "ui": { "claims": "all" } }
```

Opened directly in a browser, the page loads but cannot store records, because it saves through the artifact's database.

## How records are stored

Records are kept under `data/users/<viewer id>/`, private to each viewer. No records are in this repository.

- `m-YYYY-MM`: one document per month, `{ "items": { "<id>": { a, c, p, n, d, t, x } } }`

  | Field | Meaning |
  | --- | --- |
  | `a` | Amount in hundredths of the currency (paise for rupees) |
  | `c` | Category id |
  | `p` | Payment method |
  | `n` | Note |
  | `d` | Date, `YYYY-MM-DD` |
  | `t` | Time created, in milliseconds |
  | `x` | `1` if deleted |

- `settings`: categories and budgets, currency, repeating expenses, and the date of the last saved copy

Changes wait in the browser's local storage until the database confirms them. Keep these names when changing the code, or convert the saved data.
