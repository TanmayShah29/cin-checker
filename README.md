# CIN checker

Paste a list of CINs and LLPINs, one per line. For each one, the page says whether it is valid, exactly what is wrong if it isn't, and what it tells you: company or LLP, listed or unlisted, state, year of incorporation and company type.

Built for FileSure's take-home project.

## Try these

| Paste | What you get |
|---|---|
| `L17110MH1973PLC019786` | Valid: a listed public company in Maharashtra, from 1973 |
| `AAA-1234` | Valid: an LLP. An LLPIN holds no state, year or listing |
| `L1711OMH1973PLC019786` | Character 6 is the letter O, not a zero, with a button to change it |
| `U72200XX2050PTC012345` | Two problems: an unknown state code, and a year in the future |
| `L85101GJ1989PTC058691` | Valid, but unusual: it says listed, but a private company cannot be listed |

"Valid" means correctly formed. It does not prove that the company exists, because the page does not look anything up.

## How a pasted line becomes a result

1. **Find the numbers.** [`src/cin/list.ts`](src/cin/list.ts) splits the text into lines and finds each number, even among names, commas, labels or spaces.
2. **Check each number.** [`src/cin/check.ts`](src/cin/check.ts) splits a CIN into its six parts and checks each one. State and type codes are in [`src/cin/codes.ts`](src/cin/codes.ts).
3. **Offer a fix.** If there is one likely correction, the result carries it. [`src/cin/fix.ts`](src/cin/fix.ts) applies it only when the button is pressed, and changes only that number.
4. **Show it.** [`src/ui/present.ts`](src/ui/present.ts) turns a result into words, and the components in [`src/ui/`](src/ui) display it.

The rules know nothing about the page, so they can be tested and changed on their own. There is no server: the list stays in the browser tab.

## Decisions

- **Reject only what is impossible.** Something odd but possible gets a note instead, because the government register has odd entries of its own.
- **Never change a number silently.** A fix is a button, and it can be undone.
- **Name the exact character.** "Invalid format" does not help anyone find a letter O in 21 characters.

Every rule, with an example, is in [`docs/rules.md`](docs/rules.md). The research behind them is in [`docs/errors-and-checkers.md`](docs/errors-and-checkers.md).

## Run it

Needs Node 22.18 or later.

```bash
npm install
npm run dev      # http://localhost:5180
npm test
npm run build    # writes the site to dist/
```

`npm run real-data` runs the checker over the government's Company Master Data. The CSV files are too large for this repository. Download them from [data.gov.in](https://www.data.gov.in/resource/registrars-companies-roc-wise-company-master-data) and put them in the project folder.

## Known limits

- Two numbers with no gap between them are separated only if both are correct.
- Text stuck to a CIN, such as `NumberL17110MH1973PLC019786`, is reported as part of the number.
- A web address without `https://` or `www.` can be read as an LLPIN.
