# Rules of the CIN checker

Every rule the checker follows, with an example of each. The code is in [`check.ts`](../src/cin/check.ts) (one number), [`list.ts`](../src/cin/list.ts) (finding numbers in pasted text) and [`codes.ts`](../src/cin/codes.ts) (state and type codes).

**There are three answers:**

- **Valid:** the number is correctly formed. This does not prove that the company exists.
- **Unusual:** the number is correctly formed, but something about it is worth a second look. A note says what.
- **Not valid:** something is wrong. The checker says where, what it found and what belongs there.

## 1. The parts of a CIN

A CIN has 21 characters in six parts. This is `L17110MH1973PLC019786`:

| Characters | Part | Must be | Example | Meaning |
|---|---|---|---|---|
| 1 | Listing letter | `L` or `U` | `L` | Listed |
| 2–6 | Industry code | 5 digits | `17110` | Checked for digits only, not decoded |
| 7–8 | State code | 2 letters from the state table | `MH` | Maharashtra |
| 9–12 | Year | 4 digits, 1850 to this year | `1973` | Year of incorporation |
| 13–15 | Company type | 3 letters from the type table | `PLC` | Public company |
| 16–21 | Registration number | 6 digits | `019786` | Any 6 digits are accepted |

## 2. CIN: wrong characters and codes

| # | Rule | Example | Result |
|---|---|---|---|
| 2.1 | A number that follows every rule is valid | `L17110MH1973PLC019786` | Valid |
| 2.2 | The first letter must be L or U | `X17110MH1973PLC019786` | Not valid: character 1 is “X” |
| 2.3 | A digit is needed where the part holds digits | `U1111PMH1995PTC084504` | Not valid: character 6 is the letter “P” |
| 2.4 | A letter is needed where the part holds letters | `L171105H1973PLC019786` | Not valid: character 7 is the digit “5” |
| 2.5 | A letter from another alphabet that looks English is named as such | `L17110МH1973PLC019786` (the first M is Cyrillic) | Not valid: character 7 is from another alphabet |
| 2.6 | The state code must be in the state table | `U72200XX2010PTC012345` | Not valid: “XX” is unknown |
| 2.7 | The year cannot be in the future | `U72200KA2099PTC012345` | Not valid: 2099 has not happened yet |
| 2.8 | The year cannot be before 1850, when India got its first law for registering companies | `U72200KA1700PTC012345` | Not valid: 1700 is too early |
| 2.9 | The company type must be in the type table | `U72200KA2010ABC012345` | Not valid: “ABC” is unknown |
| 2.10 | Every problem is reported, in reading order | `X72200XX2099PTC012345` | Not valid: first letter, state and year |
| 2.11 | A slip at character 6 with no likely fix gets a note, because 26 struck-off companies have one in the government register | `U7290-MH2003PTC138551` | Not valid: character 6 is “-”, plus the note |

## 3. CIN: wrong length

| # | Rule | Example | Result |
|---|---|---|---|
| 3.1 | A part that is too short is named | `L17110MH1973PLC01978` | Not valid: the registration number has 5 digits but needs 6 |
| 3.2 | A part that is too long is named | `L171100MH1973PLC019786` | Not valid: the industry code has 6 digits but needs 5 |
| 3.3 | A missing first letter is named | `17110MH1973PLC019786` | Not valid: it should start with L or U |
| 3.4 | 21 characters can still have parts of the wrong size | `L1711MH1973PLC0197866` | Not valid: industry code too short, registration number too long |
| 3.5 | One extra character is pointed at | `L17110MH1973PLC#019786` | Not valid: character 16, “#”, does not belong |
| 3.6 | A wrong character and a missing one are both explained | `L1711OMH1973PLC01978` | Not valid: letter “O” at character 6, and the registration number is short |
| 3.7 | Other parts are still checked | `L17110XX2050ABC01978` | Not valid: state, year, type and registration number |
| 3.8 | If the parts cannot be told apart, only the length and the correct order are given | `L17110M#19#3PLC01#7` | Not valid: 2 characters too few |
| 3.9 | A number that stops early is read as far as it goes | `L17110MH1973PLC` | Not valid: it stops before the registration number. Listing, state, year and type are still shown |
| 3.10 | Two or more stray symbols are reported together, and anything else wrong is named | `L##17110MH1973PLC019786` | Not valid: characters 2–3 do not belong. Suggests `L17110MH1973PLC019786` |

## 4. CIN: correct but unusual

| # | Rule | Example | Result |
|---|---|---|---|
| 4.1 | Listed, but the type is private (PTC, OPC, FTC, GAT or ULT) | `L85101GJ1989PTC058691` | Unusual: private companies cannot be listed |
| 4.2 | The year is 9999, which appears on 103 real companies | `U99999MH9999PLC000067` | Unusual: year not recorded |
| 4.3 | The type is NIL | `U27100GJ2005NIL045428` | Unusual: no type was recorded |
| 4.4 | The type is SFC | `U72900PN2014SFC151895` | Unusual: not a documented type, seen once |

## 5. LLPIN

An LLPIN is 3 letters, a dash and 4 digits. It holds no state, year or listing, so the checker says so and does not guess.

| # | Rule | Example | Result |
|---|---|---|---|
| 5.1 | 3 letters, a dash and 4 digits is valid | `AAA-1234` | Valid: an LLP |
| 5.2 | Too few or too many letters | `AA-1234` | Not valid: “AA” has 2 characters |
| 5.3 | Too few or too many digits | `AAA-123` | Not valid: “123” has 3 characters |
| 5.4 | A wrong character in either half | `AAF-63O8` | Not valid: character 7 is the letter “O” |
| 5.5 | Starts with a letter other than A. All 268,222 real LLPINs in our data start with A | `INR-5000` | Unusual: starts with I |
| 5.6 | Could be a month and a year | `MAR-2024` | Unusual: may be a date |

## 6. Suggested fixes

A fix is only offered, on a button such as “Change letter O to digit 0”. It is never applied silently, and it is offered only if the result would be a correctly formed number.

| # | Rule | Example | Result |
|---|---|---|---|
| 6.1 | A letter typed for a digit: O or Q for 0, I or L for 1, Z for 2, S for 5, B for 8 | `L1711OMH1973PLC019786` | Not valid. Suggests `L17110MH1973PLC019786` |
| 6.2 | A digit typed for a letter: 0 for O, 1 for I or L (whichever gives a known code), 2 for Z, 5 for S, 8 for B | `U72200KA20100PC012345` | Not valid. Suggests `U72200KA2010OPC012345` |
| 6.3 | A letter from another alphabet | `ААА-1234` (Cyrillic) | Not valid. Suggests `AAA-1234` |
| 6.4 | State letters swapped | `L17110HM1973PLC019786` | Not valid. Suggests `L17110MH1973PLC019786` |
| 6.5 | Type letters in the wrong order | `L17110MH1973PCL019786` | Not valid. Suggests `L17110MH1973PLC019786` |
| 6.6 | PVT typed for PTC, or LTD for PLC | `U72200KA2010PVT012345` | Not valid. Suggests `U72200KA2010PTC012345` |
| 6.7 | A zero lost from the front of the registration number | `L17110MH1973PLC19786` | Not valid. Suggests `L17110MH1973PLC019786` |
| 6.8 | One extra character | `L17110MH1973PLC#019786` | Not valid. Suggests `L17110MH1973PLC019786` |
| 6.9 | No suggestion when the right character cannot be known | `U72200XX2010PTC012345` | Not valid. No suggestion |
| 6.10 | A part that is one character too long, when only one correct number can come of removing one | `LL17110MH1973PLC019786` | Not valid. Suggests `L17110MH1973PLC019786` |
| 6.11 | Any number of lookalike characters, if swapping them gives a known state and type | `LI7II0MHI973PLC0I9786` | Not valid: 5 characters named. Suggests `L17110MH1973PLC019786` |

## 7. Other numbers and text

| # | Rule | Example | Result |
|---|---|---|---|
| 7.1 | F and 5 digits is a foreign company number (FCRN) | `F01518` | Not valid: named as an FCRN |
| 7.2 | 5 letters, 4 digits and a letter is a PAN | `ABCPX1234Z` | Not valid: named as a PAN |
| 7.3 | 15 characters built around a PAN is a GSTIN | `27ABCPX1234Z1Z5` | Not valid: named as a GSTIN |
| 7.4 | 8 digits is probably a director number (DIN) | `01234567` | Not valid: probably a DIN |
| 7.5 | Text without digits | `Reliance Industries` | Not valid: not a CIN or LLPIN |
| 7.6 | Anything else | `12345` | Not valid: not a CIN or LLPIN |

## 8. Tidying

These differences do not change the meaning, so they are fixed before checking. The result says what was changed, except for labels, list numbers and quotes, which are left out without a message.

| # | Rule | Example | Result |
|---|---|---|---|
| 8.1 | Small letters become capitals | `l17110mh1973plc019786` | Valid |
| 8.2 | Spaces inside are removed, also in the middle of a part | `L171 10MH1973PLC019786` | Valid |
| 8.3 | Dashes, dots, slashes and underscores inside are removed | `L17110-MH-1973-PLC-019786` | Valid |
| 8.4 | A missing dash is added to an LLPIN | `AAA1234` | Valid |
| 8.5 | Long dashes become ordinary ones | `AAA–1234` | Valid |
| 8.6 | Hindi, Arabic, Persian and other Indian digits, and special letters, become ordinary ones | `L१७११०MH1973PLC019786` | Valid |
| 8.7 | Invisible characters are removed | A CIN copied from a web page or PDF | Valid |
| 8.8 | Labels are left out | `CIN: L17110MH1973PLC019786` | Valid |
| 8.9 | List numbers are left out | `1. L17110MH1973PLC019786` | Valid |
| 8.10 | Quotes, brackets and commas around it are left out | `"L17110MH1973PLC019786",` | Valid |

## 9. Finding numbers in a list

| # | Rule | Example | Result |
|---|---|---|---|
| 9.1 | Names, addresses and web addresses around a number are ignored, and the result says so | `Reliance Industries, L17110MH1973PLC019786, Mumbai 400021` | Valid: 1 result |
| 9.2 | Several numbers on one line each get a result | `L17110MH1973PLC019786 U72900KA2010PTC086596` | Valid: 2 results |
| 9.3 | Correct CINs and LLPINs with nothing between them are separated. The LLPIN must start with AA to AD | `L17110MH1973PLC019786AAA-1234` | Valid: 2 results |
| 9.4 | A damaged number beside a good one is still reported | `L17110MH1973PLC019786, AAA-12` | 1 valid and 1 not valid |
| 9.5 | Beside a good number, a damaged LLPIN counts only if it starts with A. Otherwise it is treated as an address | `L17110MH1973PLC019786, B-1204` | Valid: 1 result |
| 9.6 | Beside a good number, dates are ignored | `L17110MH1973PLC019786, May 2015` | Valid: 1 result |
| 9.7 | Beside a good number, a PAN, GSTIN or DIN is ignored | `L17110MH1973PLC019786, ABCPX1234Z` | Valid: 1 result |
| 9.8 | With a space for the dash and other text on the line, an LLPIN must start with AA to AD, as every real one does, and not be a common word (act, add) | `L17110MH1973PLC019786, Apt 1204` | Valid: 1 result |
| 9.9 | A repeated number is checked again and marked with the line it first appeared on | The same CIN on lines 1 and 3 | Line 3 says “Same number as line 1” |
| 9.10 | Blank lines give no result but still count, so line numbers match what was pasted | A blank line 2 | The next result is line 3 |
| 9.11 | Empty input gives no results | Nothing, or only spaces | No results |
| 9.12 | A spreadsheet's heading row is skipped, and the first result says so. It must be the first line, name a CIN or LLPIN column using label words only, hold no number in any script, and have more lines below it | `S.No,CIN,Company Name` on line 1 | No result for line 1 |
| 9.13 | A tab separates two cells, so a damaged number does not run across it | `2015`, tab, `AAA-1234`, tab, `2019` | Valid: 1 result |
| 9.14 | Email and web addresses are never read as an LLPIN. A CIN inside a web address is still read if it is correct, or damaged but unbroken, starting with L or U and 20 to 22 characters long | `amy1987@example.com` | Not valid: not a CIN or LLPIN |
| 9.15 | Three letters and a year joined to more text by the same slash, dot or underscore are a reference number, not an LLPIN | `INV/ABC/2019/001` | Not valid: not a CIN or LLPIN |
| 9.16 | In a postal address beside a good number, an LLPIN shape that does not start with A is a plot number | `CTS-1814, Pune, L17110MH1973PLC019786` | Valid: 1 result |
| 9.17 | A number just before a damaged CIN is not joined to it | `1001 L17110 MH1973 PLC 01978` | Not valid: only the registration number is too short |

## 10. State codes

The checker accepts these 47 codes. “Seen” is how many of the 1,236,019 well-formed CINs in our government data use the code. The data covers Maharashtra, Delhi, Gujarat, Daman and Diu, and Ladakh, so 0 means the code comes from published guides only.

| Code | State | Seen | Example |
|---|---|---|---|
| `AN` | Andaman and Nicobar Islands | 0 | `U72200AN2010PTC012345` |
| `AP` | Andhra Pradesh | 0 | `U72200AP2010PTC012345` |
| `AR` | Arunachal Pradesh | 0 | `U72200AR2010PTC012345` |
| `AS` | Assam | 1 | `U72200AS2010PTC012345` |
| `BR` | Bihar | 0 | `U72200BR2010PTC012345` |
| `CH` | Chandigarh | 1 | `U72200CH2010PTC012345` |
| `CT` | Chhattisgarh | 1 | `U72200CT2010PTC012345` |
| `DC` | Delhi (Delhi II office) | 5,268 | `U72200DC2010PTC012345` |
| `DD` | Daman and Diu | 561 | `U72200DD2010PTC012345` |
| `DL` | Delhi | 449,397 | `U72200DL2010PTC012345` |
| `DN` | Dadra and Nagar Haveli | 8 | `U72200DN2010PTC012345` |
| `GA` | Goa | 1 | `U72200GA2010PTC012345` |
| `GJ` | Gujarat | 174,227 | `U72200GJ2010PTC012345` |
| `HP` | Himachal Pradesh | 1 | `U72200HP2010PTC012345` |
| `HR` | Haryana | 54 | `U72200HR2010PTC012345` |
| `JH` | Jharkhand | 3 | `U72200JH2010PTC012345` |
| `JK` | Jammu and Kashmir | 0 | `U72200JK2010PTC012345` |
| `KA` | Karnataka | 6 | `U72200KA2010PTC012345` |
| `KL` | Kerala | 0 | `U72200KL2010PTC012345` |
| `LD` | Lakshadweep | 0 | `U72200LD2010PTC012345` |
| `LH` | Ladakh | 102 | `U72200LH2010PTC012345` |
| `ME` | Maharashtra (Nagpur office) | 2,703 | `U72200ME2010PTC012345` |
| `MH` | Maharashtra | 459,806 | `U72200MH2010PTC012345` |
| `ML` | Meghalaya | 0 | `U72200ML2010PTC012345` |
| `MN` | Manipur | 0 | `U72200MN2010PTC012345` |
| `MP` | Madhya Pradesh | 8 | `U72200MP2010PTC012345` |
| `MR` | Maharashtra (Mumbai II office) | 6,004 | `U72200MR2010PTC012345` |
| `MZ` | Mizoram | 0 | `U72200MZ2010PTC012345` |
| `NL` | Nagaland | 0 | `U72200NL2010PTC012345` |
| `OD` | Odisha | 2 | `U72200OD2010PTC012345` |
| `OR` | Odisha | 1 | `U72200OR2010PTC012345` |
| `PB` | Punjab | 2 | `U72200PB2010PTC012345` |
| `PN` | Maharashtra (Pune office) | 137,813 | `U72200PN2010PTC012345` |
| `PY` | Puducherry | 0 | `U72200PY2010PTC012345` |
| `RJ` | Rajasthan | 5 | `U72200RJ2010PTC012345` |
| `SK` | Sikkim | 0 | `U72200SK2010PTC012345` |
| `TG` | Telangana | 1 | `U72200TG2010PTC012345` |
| `TN` | Tamil Nadu | 2 | `U72200TN2010PTC012345` |
| `TR` | Tripura | 0 | `U72200TR2010PTC012345` |
| `TS` | Telangana | 0 | `U72200TS2010PTC012345` |
| `TZ` | Tamil Nadu (Coimbatore office) | 0 | `U72200TZ2010PTC012345` |
| `UP` | Uttar Pradesh | 15 | `U72200UP2010PTC012345` |
| `UR` | Uttarakhand | 1 | `U72200UR2010PTC012345` |
| `UT` | Uttarakhand | 0 | `U72200UT2010PTC012345` |
| `UW` | Uttar Pradesh (Noida office) | 17 | `U72200UW2010PTC012345` |
| `WB` | West Bengal | 8 | `U72200WB2010PTC012345` |
| `WR` | West Bengal (Kolkata II office) | 0 | `U72200WR2010PTC012345` |

A code is never tied to a year. `UW` and `MR`, for example, appear on companies registered decades before those offices opened, going by published guides.

## 11. Company types

| Code | Type | Meaning | Seen | Example |
|---|---|---|---|---|
| `PTC` | Private company | Private limited company | 1,097,819 | `U72200KA2010PTC012345` |
| `PLC` | Public company | Public limited company | 57,334 | `U72200KA2010PLC012345` |
| `NPL` | Not-for-profit company | Section 8 company, formed for charity or similar aims | 34,369 | `U72200KA2010NPL012345` |
| `OPC` | One-person company | Private company with a single member | 30,120 | `U72200KA2010OPC012345` |
| `FTC` | Private company, foreign-owned | Private subsidiary of a foreign company | 10,880 | `U72200KA2010FTC012345` |
| `PLN` | Nidhi company | Public company that takes deposits from and lends to its own members | 3,348 | `U72200KA2010PLN012345` |
| `GAT` | Private company, limited by guarantee | Members promise a fixed sum instead of holding shares | 545 | `U72200KA2010GAT012345` |
| `GOI` | Central government company | Owned by the Government of India | 508 | `U72200KA2010GOI012345` |
| `ULT` | Private company, unlimited liability | Members’ liability has no limit | 366 | `U72200KA2010ULT012345` |
| `SGC` | State government company | Owned by a state government | 357 | `U72200KA2010SGC012345` |
| `GAP` | Public company, limited by guarantee | Members promise a fixed sum instead of holding shares | 223 | `U72200KA2010GAP012345` |
| `FLC` | Public company, foreign-owned | Public subsidiary of a foreign company | 94 | `U72200KA2010FLC012345` |
| `ULL` | Public company, unlimited liability | Members’ liability has no limit | 52 | `U72200KA2010ULL012345` |
| `NIL` | Type not recorded | The register gives no company type | 3 | `U72200KA2010NIL012345` |
| `SFC` | Type unclear | A code we have seen once, on a subsidiary of a foreign company | 1 | `U72200KA2010SFC012345` |

The examples in sections 10 and 11 are made up to show the format.

## 12. What the checker does not do

- It does not look the number up, so it cannot say whether the company exists or is still active.
- It does not decode the industry code, because the same code can mean different things in different editions of the official list.
- It cannot spot a wrong digit that still makes a correctly formed number. CINs and LLPINs have no check digit.
- It cannot tell when a CIN is out of date, for example when a company was listed after the number was issued.
