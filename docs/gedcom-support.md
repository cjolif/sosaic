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
| `SOUR`  | Source: book, register, census…                | ❌     |                                        |
| `REPO`  | Repository: archive or library holding sources | ❌     |                                        |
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
`OBJE`. Sosaic reads only `DATE` (see [Dates](#dates)) and `PLAC` (as a single string).

| Tag                                            | Event                                   | Status |
| ---------------------------------------------- | --------------------------------------- | ------ |
| `BIRT`                                         | Birth                                   | 🟡     |
| `DEAT`                                         | Death                                   | 🟡     |
| `CHR`, `BAPM`                                  | Christening, baptism                    | ❌     |
| `BURI`, `CREM`                                 | Burial, cremation                       | ❌     |
| `ADOP`                                         | Adoption                                | ❌     |
| `BARM`, `BASM`, `BLES`, `CONF`, `FCOM`, `ORDN` | Religious events                        | ❌     |
| `NATU`, `EMIG`, `IMMI`                         | Naturalization, emigration, immigration | ❌     |
| `CENS`                                         | Census                                  | ❌     |
| `PROB`, `WILL`                                 | Probate, will                           | ❌     |
| `GRAD`, `RETI`                                 | Graduation, retirement                  | ❌     |
| `EVEN`                                         | Custom event, described by `TYPE`       | ❌     |

### Attributes

| Tag                           | Meaning                                            | Status |
| ----------------------------- | -------------------------------------------------- | ------ |
| `OCCU`                        | Occupation                                         | ❌     |
| `RESI`                        | Residence                                          | ❌     |
| `EDUC`                        | Education                                          | ❌     |
| `RELI`                        | Religion                                           | ❌     |
| `NATI`                        | Nationality                                        | ❌     |
| `TITL`                        | Title of nobility                                  | ❌     |
| `DSCR`                        | Physical description                               | ❌     |
| `NCHI`, `NMR`                 | Number of children, of marriages                   | ❌     |
| `PROP`, `CAST`, `SSN`, `IDNO` | Possessions, caste, social security and other ids  | ❌     |
| `FACT`                        | Custom attribute (GEDCOM 7.0), described by `TYPE` | ❌     |

### Links

| Tag             | Meaning                                            | Status | Notes                                            |
| --------------- | -------------------------------------------------- | ------ | ------------------------------------------------ |
| `FAMC`          | Child in a family                                  | ✅     |                                                  |
| `FAMC` / `PEDI` | Kind of filiation: birth, adopted, foster, sealing | ✅     | Unknown without `PEDI`; other values are `other` |
| `FAMS`          | Spouse in a family                                 | ✅     |                                                  |
| `ASSO` / `RELA` | Associate (godparent, witness) and the relation    | ❌     |                                                  |
| `ALIA`          | Possibly the same person as another record         | ❌     |                                                  |

### Other

| Tag                          | Meaning                                                  | Status | Notes                                   |
| ---------------------------- | -------------------------------------------------------- | ------ | --------------------------------------- |
| `NOTE` (inline)              | Note text, including `CONT` / `CONC` continuations       | ✅     |                                         |
| `NOTE @N1@`                  | Reference to a shared note                               | ✅     | References to missing notes are ignored |
| `SNOTE @N1@`                 | Reference to a shared note (GEDCOM 7.0)                  | ✅     | References to missing notes are ignored |
| `SOUR`                       | Source citation, with `PAGE` and `QUAY` (confidence 0–3) | ❌     |                                         |
| `OBJE`                       | Multimedia link                                          | ❌     |                                         |
| `RESN`                       | Restriction: confidential, locked, privacy               | ❌     | Not honoured                            |
| `CHAN`                       | Date of last change                                      | ❌     |                                         |
| `REFN`, `RIN`, `UID`, `_UID` | User, record and unique identifiers                      | ❌     |                                         |

## Family (`FAM`)

| Tag                                    | Meaning                              | Status |
| -------------------------------------- | ------------------------------------ | ------ |
| `HUSB`, `WIFE`                         | Partners                             | ✅     |
| `CHIL`                                 | Children                             | ✅     |
| `NCHI`                                 | Number of children                   | ❌     |
| `MARR`                                 | Marriage                             | 🟡     |
| `DIV`, `DIVF`, `ANUL`                  | Divorce, divorce filed, annulment    | ❌     |
| `ENGA`                                 | Engagement                           | ❌     |
| `MARB`, `MARC`, `MARL`, `MARS`         | Banns, contract, licence, settlement | ❌     |
| `CENS`, `RESI`, `EVEN`                 | Census, residence, custom event      | ❌     |
| `NOTE`, `SOUR`, `OBJE`, `RESN`, `CHAN` | As for individuals                   | ❌     |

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

✅ dates are interpreted into day, month and year of the Gregorian calendar, keeping the text as
written for display. Month names are case-insensitive and the explicit `@#DGREGORIAN@` escape is
accepted. Invalid dates, such as `31 APR 1890` or `29 FEB 1900`, are kept as text.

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

1. Baptism (`BAPM`)
2. Christening (`CHR`)
3. Burial (`BURI`)
4. Occupation (`OCCU`)
5. Sosa numbers (ahnentafel) from a chosen root individual
6. Residence (`RESI`)
7. Several names per individual, with their type (`NAME` / `TYPE`: birth, married, also known as)
8. Source records (`SOUR` record: title, author, publication)
9. Source citations on life events (`SOUR` with `PAGE`)
10. Source citations on individuals and families
11. Repositories (`REPO`)
12. Citation quality (`QUAY`)
13. Notes on life events
14. Divorce (`DIV`)
15. Privacy restrictions (`RESN`)
16. Address of an event (`ADDR`)
17. French Republican calendar (`@#DFRENCH R@`)
18. Age at an event (`AGE`)
19. Title of nobility (`TITL`)
20. Surname prefix (`SPFX`: de, van)
21. Name prefix (`NPFX`: Dr.)
22. Name suffix (`NSFX`: Jr.)
23. Nickname (`NICK`)
24. Cremation (`CREM`)
25. Adoption event (`ADOP`)
26. Custom event (`EVEN` with `TYPE`)
27. Custom attribute (`FACT` with `TYPE`)
28. Engagement (`ENGA`)
29. Marriage banns (`MARB`)
30. Marriage contract (`MARC`)
31. Emigration (`EMIG`)
32. Immigration (`IMMI`)
33. Naturalization (`NATU`)
34. Census (`CENS`)
35. Cause of an event (`CAUS`), e.g. cause of death
36. Religion (`RELI`)
37. Education (`EDUC`)
38. Nationality (`NATI`)
39. Will (`WILL`)
40. Probate (`PROB`)
41. Confirmation (`CONF`)
42. First communion (`FCOM`)
43. Ordination (`ORDN`)
44. Bar mitzvah (`BARM`)
45. Bat mitzvah (`BASM`)
46. Blessing (`BLES`)
47. Graduation (`GRAD`)
48. Retirement (`RETI`)
49. Annulment (`ANUL`)
50. Divorce filed (`DIVF`)
51. Marriage licence (`MARL`)
52. Marriage settlement (`MARS`)
53. Dual years (`11 FEB 1750/51`)
54. Date phrases (`INT 1900 (…)`, `(…)`)
55. `@@` escaping in values
56. Multimedia links (`OBJE`)
57. GEDZIP archives (`.gdz`: GEDCOM 7.0 with media)
58. Associates (`ASSO` with `RELA`): godparents, witnesses
59. Aliases (`ALIA`)
60. Physical description (`DSCR`)
61. Number of children (`NCHI`)
62. Number of marriages (`NMR`)
63. Possessions (`PROP`)
64. Caste (`CAST`)
65. Identification number (`IDNO`)
66. Social security number (`SSN`)
67. Phonetic name (`FONE`)
68. Romanized name (`ROMN`)
69. Exporting software name and version (`HEAD` / `SOUR` / `NAME`, `VERS`)
70. Export date (`HEAD` / `DATE`)
71. File language (`HEAD` / `LANG`)
72. Place hierarchy (`HEAD` / `PLAC` / `FORM`)
73. Submitter (`SUBM`)
74. Last change date (`CHAN`)
75. Unique identifiers (`UID`, `_UID`)
76. Record identifiers (`REFN`, `RIN`)
77. Married surname custom tag (`_MARNM`)
78. UTF-16 files
79. ANSEL character encoding
80. Julian calendar (`@#DJULIAN@`)
81. Hebrew calendar (`@#DHEBREW@`)
