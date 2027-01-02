# GEDCOM support

What the GEDCOM format contains, what Sosaic reads today, and in which order to add the rest.
Keep this file up to date when `packages/gedcom` starts reading a new tag.

Specifications: [GEDCOM 5.5.1](https://gedcom.io/specifications/ged551.pdf) (what most software
exports) and [GEDCOM 7.0](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html).

## Format in one paragraph

A GEDCOM file is a list of lines `level [@xref@] TAG [value]`. A line belongs to the closest line
above it with a lower level, which builds a hierarchy of **structures**. Level-0 structures are
**records**, identified by an xref such as `@I1@`; other structures refer to records by putting that
xref as their value (a **pointer**). Long values continue on `CONT` (new line) and `CONC`
(concatenated) lines. Tags starting with `_` are custom extensions of the exporting software.

Legend: ✅ supported · 🟡 partly supported · ❌ not supported

## Records (level 0)

| Tag     | Record                                         | Status | Notes                                  |
| ------- | ---------------------------------------------- | ------ | -------------------------------------- |
| `HEAD`  | Header: file metadata                          | 🟡     | See [Header](#header-head)             |
| `INDI`  | Individual                                     | 🟡     | See [Individual](#individual-indi)     |
| `FAM`   | Family                                         | 🟡     | See [Family](#family-fam)              |
| `SOUR`  | Source: book, register, census…                | 🟡     | See [Source](#source-sour)             |
| `REPO`  | Repository: archive or library holding sources | 🟡     | See [Repository](#repository-repo)     |
| `NOTE`  | Shared note, referenced by several records     | ✅     | Shown where an individual refers to it |
| `SNOTE` | Shared note (GEDCOM 7.0 replacement of `NOTE`) | ✅     | Shown where an individual refers to it |
| `OBJE`  | Multimedia object: photo, scan                 | ❌     |                                        |
| `SUBM`  | Submitter: who produced the file               | ❌     |                                        |
| `TRLR`  | Trailer: end of file                           | ✅     | Nothing to read                        |

## Header (`HEAD`)

| Tag                                    | Meaning                                            | Status |
| -------------------------------------- | -------------------------------------------------- | ------ |
| `GEDC` / `VERS`                        | GEDCOM version                                     | ✅     |
| `SOUR`                                 | Exporting software                                 | ✅     |
| `SOUR` / `VERS`, `NAME`                | Software version and name                          | ❌     |
| `CHAR`                                 | Character encoding (UTF-8, ANSEL…)                 | 🟡     |
| `DATE` / `TIME`                        | Export date                                        | ❌     |
| `LANG`                                 | Language of the file                               | ❌     |
| `PLAC` / `FORM`                        | Place hierarchy (city, county, country…)           | ❌     |
| `SUBM`, `DEST`, `FILE`, `COPR`, `NOTE` | Submitter, destination, file name, copyright, note | ❌     |

`CHAR` is read but not acted on: files are always decoded as UTF-8, so ANSEL files show garbled
accented characters.

## Individual (`INDI`)

### Names

| Tag             | Meaning                                        | Status | Notes                         |
| --------------- | ---------------------------------------------- | ------ | ----------------------------- |
| `NAME`          | Name, surname between slashes: `Jean /Martin/` | 🟡     | Only the first `NAME` is read |
| `GIVN`, `SURN`  | Given name, surname                            | ✅     |                               |
| `NPFX`, `NSFX`  | Prefix (Dr.), suffix (Jr.)                     | ❌     |                               |
| `SPFX`          | Surname prefix (de, van)                       | ❌     |                               |
| `NICK`          | Nickname                                       | ❌     |                               |
| `NAME` / `TYPE` | Birth name, married name, also known as…       | ❌     |                               |
| `FONE`, `ROMN`  | Phonetic and romanized forms                   | ❌     |                               |

### Sex

| Tag   | Meaning                            | Status |
| ----- | ---------------------------------- | ------ |
| `SEX` | `M`, `F`, `U`; GEDCOM 7.0 adds `X` | ✅     |

### Life events

Each event can carry `DATE`, `PLAC`, `AGE`, `CAUS` (cause), `ADDR`, `TYPE`, `NOTE`, `SOUR` and
`OBJE`. Sosaic reads only `DATE` (see [Dates](#dates)), `PLAC` (as a single string) and `SOUR`
(see [Source citations](#source-citations-sour)); the other details have their own items in the
[implementation priorities](#implementation-priorities).
✅ means the event is read, every occurrence, in the order of the file. An event recorded without
detail (`1 DEAT Y`) is kept.

| Tag                                            | Event                                                   | Status |
| ---------------------------------------------- | ------------------------------------------------------- | ------ |
| `BIRT`                                         | Birth                                                   | ✅     |
| `DEAT`                                         | Death                                                   | ✅     |
| `CHR`, `BAPM`                                  | Christening, baptism                                    | ✅     |
| `BURI`                                         | Burial                                                  | ✅     |
| `CREM`                                         | Cremation                                               | ❌     |
| `ADOP`                                         | Adoption                                                | ❌     |
| `BARM`, `BASM`, `BLES`, `CONF`, `FCOM`, `ORDN` | Religious events                                        | ❌     |
| `NATU`, `EMIG`, `IMMI`                         | Naturalization, emigration, immigration                 | ❌     |
| `CENS`                                         | Census                                                  | ❌     |
| `PROB`, `WILL`                                 | Probate, will                                           | ❌     |
| `GRAD`, `RETI`                                 | Graduation, retirement                                  | ❌     |
| `EVEN`                                         | Custom event, described by `TYPE`                       | ❌     |
| `BAPL`, `CONL`, `INIL`, `ENDL`, `SLGC`         | Latter-day Saint ordinances, with their status (`STAT`) | ❌     |

### Attributes

Attributes are read as life events whose line value is their description, e.g. the occupation
`1 OCCU Printer`.

| Tag                           | Meaning                                            | Status |
| ----------------------------- | -------------------------------------------------- | ------ |
| `OCCU`                        | Occupation                                         | ✅     |
| `RESI`                        | Residence                                          | ✅     |
| `EDUC`                        | Education                                          | ❌     |
| `RELI`                        | Religion                                           | ❌     |
| `NATI`                        | Nationality                                        | ❌     |
| `TITL`                        | Title of nobility                                  | ❌     |
| `DSCR`                        | Physical description                               | ❌     |
| `NCHI`, `NMR`                 | Number of children, of marriages                   | ❌     |
| `PROP`, `CAST`, `SSN`, `IDNO` | Possessions, caste, social security and other ids  | ❌     |
| `FACT`                        | Custom attribute (GEDCOM 7.0), described by `TYPE` | ❌     |

### Links

| Tag             | Meaning                                                | Status | Notes                                            |
| --------------- | ------------------------------------------------------ | ------ | ------------------------------------------------ |
| `FAMC`          | Child in a family                                      | ✅     |                                                  |
| `FAMC` / `PEDI` | Kind of filiation: birth, adopted, foster, sealing     | ✅     | Unknown without `PEDI`; other values are `other` |
| `FAMC` / `STAT` | Status of the filiation: challenged, disproven, proven | ✅     | Other values are ignored                         |
| `FAMS`          | Spouse in a family                                     | ✅     |                                                  |
| `ASSO` / `RELA` | Associate (godparent, witness) and the relation        | ❌     |                                                  |
| `ALIA`          | Possibly the same person as another record             | ❌     |                                                  |

### Other

| Tag                          | Meaning                                            | Status | Notes                                          |
| ---------------------------- | -------------------------------------------------- | ------ | ---------------------------------------------- |
| `NOTE` (inline)              | Note text, including `CONT` / `CONC` continuations | ✅     |                                                |
| `NOTE @N1@`                  | Reference to a shared note                         | ✅     | References to missing notes are ignored        |
| `SNOTE @N1@`                 | Reference to a shared note (GEDCOM 7.0)            | ✅     | References to missing notes are ignored        |
| `SOUR`                       | Source citation                                    | 🟡     | See [Source citations](#source-citations-sour) |
| `OBJE`                       | Multimedia link                                    | ❌     |                                                |
| `RESN`                       | Restriction: confidential, locked, privacy         | ❌     | Not honoured                                   |
| `CHAN`                       | Date of last change                                | ❌     |                                                |
| `REFN`, `RIN`, `UID`, `_UID` | User, record and unique identifiers                | ❌     |                                                |

## Family (`FAM`)

| Tag                            | Meaning                                                           | Status |
| ------------------------------ | ----------------------------------------------------------------- | ------ |
| `HUSB`, `WIFE`                 | Partners                                                          | ✅     |
| `CHIL`                         | Children                                                          | ✅     |
| `NCHI`                         | Number of children                                                | ❌     |
| `MARR`                         | Marriage                                                          | ✅     |
| `DIV`, `DIVF`, `ANUL`          | Divorce, divorce filed, annulment                                 | ❌     |
| `ENGA`                         | Engagement                                                        | ❌     |
| `MARB`, `MARC`, `MARL`, `MARS` | Banns, contract, licence, settlement                              | ❌     |
| `SLGS`                         | Latter-day Saint sealing of the spouses, with its status (`STAT`) | ❌     |
| `CENS`, `RESI`, `EVEN`         | Census, residence, custom event                                   | ❌     |
| `SOUR`                         | Source citation, see [Source citations](#source-citations-sour)   | 🟡     |
| `NOTE`, `OBJE`, `RESN`, `CHAN` | As for individuals                                                | ❌     |

## Source citations (`SOUR`)

Citations are read on individuals, families and their life events.

| Tag                                    | Meaning                                                | Status | Notes                                       |
| -------------------------------------- | ------------------------------------------------------ | ------ | ------------------------------------------- |
| `SOUR @S1@`                            | Reference to a source record                           | ✅     | References to missing sources are not shown |
| `SOUR` (inline)                        | Source described in place                              | ✅     |                                             |
| `PAGE`                                 | Where to look in the source                            | ✅     |                                             |
| `QUAY`                                 | Confidence, 0 to 3                                     | ✅     | Other values are ignored                    |
| `DATA`, `TEXT`, `EVEN`, `NOTE`, `OBJE` | Recording date, transcription, event cited, note, scan | ❌     |                                             |

## Source (`SOUR`)

| Tag                                    | Meaning                                                 | Status |
| -------------------------------------- | ------------------------------------------------------- | ------ |
| `TITL`                                 | Title                                                   | ✅     |
| `AUTH`                                 | Author                                                  | ✅     |
| `PUBL`                                 | Publication                                             | ✅     |
| `REPO`                                 | Repository holding the source                           | ✅     |
| `REPO` / `CALN`                        | Call number in the repository                           | ✅     |
| `ABBR`, `TEXT`, `DATA`, `NOTE`, `OBJE` | Short title, transcription, events recorded, note, scan | ❌     |

## Repository (`REPO`)

| Tag                                    | Meaning                        | Status |
| -------------------------------------- | ------------------------------ | ------ |
| `NAME`                                 | Name                           | ✅     |
| `ADDR`, `PHON`, `EMAIL`, `WWW`, `NOTE` | Address, contact details, note | ❌     |

## Dates

| Form                   | Example                                     | Status |
| ---------------------- | ------------------------------------------- | ------ |
| Exact, partial         | `12 MAR 1890`, `MAR 1890`, `1890`           | ✅     |
| Approximate            | `ABT 1895`, `CAL 1895`, `EST 1895`          | ✅     |
| Before, after, between | `BEF 1900`, `AFT 1900`, `BET 1900 AND 1910` | ✅     |
| Period                 | `FROM 1900 TO 1910`, `FROM 1900`, `TO 1910` | ✅     |
| Dual year              | `11 FEB 1750/51`                            | 🟡     |
| Date phrase            | `(about the war)`, `INT 1900 (…)`           | 🟡     |
| Other calendars        | `@#DJULIAN@`, `@#DFRENCH R@`, `@#DHEBREW@`  | 🟡     |

✅ dates are interpreted into day, month and year of the Gregorian calendar, and displayed in
words, e.g. `BEF 1900` as “before 1900”. Month names are case-insensitive and the explicit
`@#DGREGORIAN@` escape is accepted. Invalid dates, such as `31 APR 1890` or `29 FEB 1900`, are kept as text.

🟡 dates are kept and displayed as written, but not interpreted: they cannot be sorted, compared or
used to compute ages.

## File level

| Feature                                | Status | Notes            |
| -------------------------------------- | ------ | ---------------- |
| UTF-8, with or without byte order mark | ✅     |                  |
| CRLF, CR and LF line endings           | ✅     |                  |
| ANSEL, ASCII extended encodings        | ❌     | Decoded as UTF-8 |
| UTF-16                                 | ❌     |                  |
| `@@` escaping in values                | ❌     | Shown as `@@`    |
| Custom `_` tags                        | ❌     | Ignored          |
| GEDZIP (`.gdz`: GEDCOM 7.0 with media) | ❌     |                  |

## Implementation priorities

One item per priority, highest first, ordered by value for people browsing their family tree
relative to the effort.

1. Several names per individual, with their type (`NAME` / `TYPE`: birth, married, also known as)
2. Notes on life events
3. Divorce (`DIV`)
4. Privacy restrictions (`RESN`)
5. Address of an event (`ADDR`)
6. French Republican calendar (`@#DFRENCH R@`)
7. Age at an event (`AGE`)
8. Title of nobility (`TITL`)
9. Surname prefix (`SPFX`: de, van)
10. Name prefix (`NPFX`: Dr.)
11. Name suffix (`NSFX`: Jr.)
12. Nickname (`NICK`)
13. Cremation (`CREM`)
14. Adoption event (`ADOP`)
15. Custom event (`EVEN` with `TYPE`)
16. Custom attribute (`FACT` with `TYPE`)
17. Engagement (`ENGA`)
18. Marriage banns (`MARB`)
19. Marriage contract (`MARC`)
20. Emigration (`EMIG`)
21. Immigration (`IMMI`)
22. Naturalization (`NATU`)
23. Census (`CENS`)
24. Cause of an event (`CAUS`), e.g. cause of death
25. Religion (`RELI`)
26. Education (`EDUC`)
27. Nationality (`NATI`)
28. Will (`WILL`)
29. Probate (`PROB`)
30. Confirmation (`CONF`)
31. First communion (`FCOM`)
32. Ordination (`ORDN`)
33. Bar mitzvah (`BARM`)
34. Bat mitzvah (`BASM`)
35. Blessing (`BLES`)
36. Graduation (`GRAD`)
37. Retirement (`RETI`)
38. Annulment (`ANUL`)
39. Divorce filed (`DIVF`)
40. Marriage licence (`MARL`)
41. Marriage settlement (`MARS`)
42. Dual years (`11 FEB 1750/51`)
43. Date phrases (`INT 1900 (…)`, `(…)`)
44. `@@` escaping in values
45. Multimedia links (`OBJE`)
46. GEDZIP archives (`.gdz`: GEDCOM 7.0 with media)
47. Associates (`ASSO` with `RELA`): godparents, witnesses
48. Aliases (`ALIA`)
49. Physical description (`DSCR`)
50. Number of children (`NCHI`)
51. Number of marriages (`NMR`)
52. Possessions (`PROP`)
53. Caste (`CAST`)
54. Identification number (`IDNO`)
55. Social security number (`SSN`)
56. Phonetic name (`FONE`)
57. Romanized name (`ROMN`)
58. Exporting software name and version (`HEAD` / `SOUR` / `NAME`, `VERS`)
59. Export date (`HEAD` / `DATE`)
60. File language (`HEAD` / `LANG`)
61. Place hierarchy (`HEAD` / `PLAC` / `FORM`)
62. Submitter (`SUBM`)
63. Last change date (`CHAN`)
64. Unique identifiers (`UID`, `_UID`)
65. Record identifiers (`REFN`, `RIN`)
66. Married surname custom tag (`_MARNM`)
67. UTF-16 files
68. ANSEL character encoding
69. Julian calendar (`@#DJULIAN@`)
70. Hebrew calendar (`@#DHEBREW@`)
71. Latter-day Saint ordinances (`BAPL`, `CONL`, `INIL`, `ENDL`, `SLGC`, `SLGS`), with their status (`STAT`)
