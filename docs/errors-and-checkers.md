# Which errors happen, and what existing checkers say

## Where the evidence comes from

- **Real data:** 1,507,791 rows from [Company Master Data on data.gov.in](https://www.data.gov.in/resource/registrars-companies-roc-wise-company-master-data), published 13 October 2026. States: Maharashtra 766,814, Delhi 512,600, Gujarat 227,603, Daman and Diu 668, Ladakh 106.
- **Checkers tested on 30 December 2026:** [CorpLawUpdates](https://www.corplawupdates.in/tools/cin-decoder), which decodes, and [LegalJini](https://legaljini.com/tools/cin-search/), which looks up the register.

The data shows errors inside the government register. It cannot show how often people mistype, so the typing errors below are cases we chose to test, not measured rates.

## Errors and oddities in the register

| What we found | Real companies | What our checker does |
|---|---|---|
| Letter or symbol as character 6, such as `U1111PMH1995PTC084504` | 26, all struck off | Not valid. Names the character and says the register has the same slip |
| Year 9999 | 103 | Valid but unusual: the year was not recorded |
| Year 5600 | 1 | Not valid: the year is in the future |
| Listed (`L`) with a private type (`PTC`) | 22 | Valid but unusual: one of the two may be out of date |
| Type `NIL` | 3 | Valid but unusual: no type recorded |
| Type `SFC` | 1 | Valid but unusual: not a documented type |
| Type `PLN`, missing from most guides | 3,348 | Valid: Nidhi company |
| Foreign company number, such as `F01518` | 3,549 | Named as an FCRN, not a CIN or LLPIN |

A well-formed CIN can also be out of date. In 2,186 rows its year differs from the registration date (often because that date is a placeholder), and in 19 its first letter differs from the listing column. The checker reads what the number says. It cannot see these differences.

## How the two checkers respond

| Input | CorpLawUpdates | LegalJini |
|---|---|---|
| Real CIN with a letter as character 6 | "Invalid CIN Format" | No match |
| Unknown state `XX` | Accepts it | No match |
| Unknown type `ABC`, or `PCL` for `PLC` | Accepts it as "Public Limited Company" | No match |
| Year 1700, 2099 or 9999 | Accepts it | No match for 2099; others not tested |
| Codes `PN`, `DC`, `UW`, `TS` | Accepts, but shows "State Code (PN)" with no state name | Not tested, except a made-up `UW` number: no match |
| Type `PLN` (Nidhi) | "Public Limited Company" | Not tested |
| 20 characters, last digit missing | "Invalid CIN Format" | Shows Reliance, with no warning |
| 20 characters, leading zero lost | "Invalid CIN Format" | No match |
| 22 characters | "Invalid CIN Format" | No match |
| Spaces inside | "Invalid CIN Format" | Finds the company |
| Dashes inside, or a trailing comma | "Invalid CIN Format" | No match |
| `CIN:` in front | "Invalid CIN Format" | No match |
| Two CINs on one line | "Invalid CIN Format" | No match |
| LLPIN without its dash | Recognised as an LLPIN, not checked | No match |
| Foreign company number | "Invalid CIN Format" | Finds the company |
| PAN, GSTIN or a company name | "Invalid CIN Format" | Not tested |

**The gap:** neither checker ever says which character is wrong or what belongs there. One accepts impossible numbers. The other cannot tell a typing slip from a company that does not exist.

## Decisions that follow

1. Three answers, not two: valid, valid but unusual, not valid.
2. Every problem gives its position, what was found and what belongs there.
3. A likely fix is offered, never applied silently.
4. A code is never tied to a year. `UW`, `MR` and `DC` came into use for offices created in 2026 according to published guides, yet they appear on companies registered decades earlier.
5. "Valid" means well formed. It does not mean that the company exists.

## Not confirmed by the data

`TS`, `UT`, `TZ` and `WR` are accepted because published guides list them, but they do not appear in these files. The same goes for 14 ordinary state codes, such as `KL` and `BR`, because we have no file for those states and no company that moved from them.
