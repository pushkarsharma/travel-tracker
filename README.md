# Travel tracker

Records which countries you were in and when, and shows it as:

- **World map** shaded by days spent, with date ranges on hover. Places too small to see get a dot.
- **Timeline** with one row per year and a bar for each stay.
- **Date lookup**: pick any day to see where you were.
- **Profiles** keep each person's stays separate.
- **PDF report** with the totals, map, timeline and every stay.
- **Country list, totals and a table of every stay**, filterable by year.

## Run it

```sh
npm install
npm run dev      # development server
npm test         # date, counting and CSV tests
npm run build    # one self-contained file: dist/index.html
```

`dist/index.html` needs no server. Open it directly, or put it on any static host.

## Your data

Stays are saved in the browser's local storage and sent nowhere. They belong to that browser and that address, so use **Export CSV** for backups and to move between devices. Each CSV holds one profile. Importing adds to the selected profile and skips stays you already have.

```csv
country,place,start,end,notes
Japan,Kyoto,2024-03-03,2024-03-14,Cherry blossom
PT,Lisbon,2025-01-10,,
```

`country` takes a name or ISO code. Dates are `YYYY-MM-DD`. An empty `end` means you're still there.

## Exporting a PDF

**Export PDF** opens the browser's print dialog with a report for the selected profile and period. Choose "Save as PDF" as the destination.

## How days are counted

- Arrival and departure days both count towards a country.
- A day shared by two countries counts once in "Days abroad".
- Future days aren't counted until they happen; future stays show as planned.

These are calendar-day totals, not a visa or tax residency calculation.

## Data sources

Map shapes come from Natural Earth via `world-atlas`, and country names from `world-countries`. `npm run countries` regenerates `src/countries.json`.
