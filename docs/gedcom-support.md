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
| `FAMC` / `STAT` | Status of the filiation: challenged, disproven, proven | ❌     | Disproven filiations are shown like any other    |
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
| `QUAY`                                 | Confidence, 0 to 3                                     | ❌     |                                             |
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

1. Citation quality (`QUAY`)
2. Status of a filiation (`FAMC` / `STAT`: challenged, disproven, proven)
3. Several names per individual, with their type (`NAME` / `TYPE`: birth, married, also known as)
4. Notes on life events
5. Divorce (`DIV`)
6. Privacy restrictions (`RESN`)
7. Address of an event (`ADDR`)
8. French Republican calendar (`@#DFRENCH R@`)
9. Age at an event (`AGE`)
10. Title of nobility (`TITL`)
11. Surname prefix (`SPFX`: de, van)
12. Name prefix (`NPFX`: Dr.)
13. Name suffix (`NSFX`: Jr.)
14. Nickname (`NICK`)
15. Cremation (`CREM`)
16. Adoption event (`ADOP`)
17. Custom event (`EVEN` with `TYPE`)
18. Custom attribute (`FACT` with `TYPE`)
19. Engagement (`ENGA`)
20. Marriage banns (`MARB`)
21. Marriage contract (`MARC`)
22. Emigration (`EMIG`)
23. Immigration (`IMMI`)
24. Naturalization (`NATU`)
25. Census (`CENS`)
26. Cause of an event (`CAUS`), e.g. cause of death
27. Religion (`RELI`)
28. Education (`EDUC`)
29. Nationality (`NATI`)
30. Will (`WILL`)
31. Probate (`PROB`)
32. Confirmation (`CONF`)
33. First communion (`FCOM`)
34. Ordination (`ORDN`)
35. Bar mitzvah (`BARM`)
36. Bat mitzvah (`BASM`)
37. Blessing (`BLES`)
38. Graduation (`GRAD`)
39. Retirement (`RETI`)
40. Annulment (`ANUL`)
41. Divorce filed (`DIVF`)
42. Marriage licence (`MARL`)
43. Marriage settlement (`MARS`)
44. Dual years (`11 FEB 1750/51`)
45. Date phrases (`INT 1900 (…)`, `(…)`)
46. `@@` escaping in values
47. Multimedia links (`OBJE`)
48. GEDZIP archives (`.gdz`: GEDCOM 7.0 with media)
49. Associates (`ASSO` with `RELA`): godparents, witnesses
50. Aliases (`ALIA`)
51. Physical description (`DSCR`)
52. Number of children (`NCHI`)
53. Number of marriages (`NMR`)
54. Possessions (`PROP`)
55. Caste (`CAST`)
56. Identification number (`IDNO`)
57. Social security number (`SSN`)
58. Phonetic name (`FONE`)
59. Romanized name (`ROMN`)
60. Exporting software name and version (`HEAD` / `SOUR` / `NAME`, `VERS`)
61. Export date (`HEAD` / `DATE`)
62. File language (`HEAD` / `LANG`)
63. Place hierarchy (`HEAD` / `PLAC` / `FORM`)
64. Submitter (`SUBM`)
65. Last change date (`CHAN`)
66. Unique identifiers (`UID`, `_UID`)
67. Record identifiers (`REFN`, `RIN`)
68. Married surname custom tag (`_MARNM`)
69. UTF-16 files
70. ANSEL character encoding
71. Julian calendar (`@#DJULIAN@`)
72. Hebrew calendar (`@#DHEBREW@`)
73. Latter-day Saint ordinances (`BAPL`, `CONL`, `INIL`, `ENDL`, `SLGC`, `SLGS`), with their status (`STAT`)
