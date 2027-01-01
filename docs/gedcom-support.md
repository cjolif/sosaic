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

| Tag             | Meaning                                            | Status | Notes                                         |
| --------------- | -------------------------------------------------- | ------ | --------------------------------------------- |
| `FAMC`          | Child in a family                                  | 🟡     | Several are kept, but their `PEDI` is ignored |
| `FAMC` / `PEDI` | Kind of filiation: birth, adopted, foster, sealing | ❌     | Adoptive parents show as birth parents        |
| `FAMS`          | Spouse in a family                                 | ✅     |                                               |
| `ASSO` / `RELA` | Associate (godparent, witness) and the relation    | ❌     |                                               |
| `ALIA`          | Possibly the same person as another record         | ❌     |                                               |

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

1. Filiation type (`FAMC` / `PEDI`): birth, adopted, foster
2. Baptism (`BAPM`)
3. Christening (`CHR`)
4. Burial (`BURI`)
5. Occupation (`OCCU`)
6. Sosa numbers (ahnentafel) from a chosen root individual
7. Residence (`RESI`)
8. Several names per individual, with their type (`NAME` / `TYPE`: birth, married, also known as)
9. Source records (`SOUR` record: title, author, publication)
10. Source citations on life events (`SOUR` with `PAGE`)
11. Source citations on individuals and families
12. Repositories (`REPO`)
13. Citation quality (`QUAY`)
14. Notes on life events
15. Divorce (`DIV`)
16. Privacy restrictions (`RESN`)
17. Address of an event (`ADDR`)
18. French Republican calendar (`@#DFRENCH R@`)
19. Age at an event (`AGE`)
20. Title of nobility (`TITL`)
21. Surname prefix (`SPFX`: de, van)
22. Name prefix (`NPFX`: Dr.)
23. Name suffix (`NSFX`: Jr.)
24. Nickname (`NICK`)
25. Cremation (`CREM`)
26. Adoption event (`ADOP`)
27. Custom event (`EVEN` with `TYPE`)
28. Custom attribute (`FACT` with `TYPE`)
29. Engagement (`ENGA`)
30. Marriage banns (`MARB`)
31. Marriage contract (`MARC`)
32. Emigration (`EMIG`)
33. Immigration (`IMMI`)
34. Naturalization (`NATU`)
35. Census (`CENS`)
36. Cause of an event (`CAUS`), e.g. cause of death
37. Religion (`RELI`)
38. Education (`EDUC`)
39. Nationality (`NATI`)
40. Will (`WILL`)
41. Probate (`PROB`)
42. Confirmation (`CONF`)
43. First communion (`FCOM`)
44. Ordination (`ORDN`)
45. Bar mitzvah (`BARM`)
46. Bat mitzvah (`BASM`)
47. Blessing (`BLES`)
48. Graduation (`GRAD`)
49. Retirement (`RETI`)
50. Annulment (`ANUL`)
51. Divorce filed (`DIVF`)
52. Marriage licence (`MARL`)
53. Marriage settlement (`MARS`)
54. Dual years (`11 FEB 1750/51`)
55. Date phrases (`INT 1900 (…)`, `(…)`)
56. `@@` escaping in values
57. Multimedia links (`OBJE`)
58. GEDZIP archives (`.gdz`: GEDCOM 7.0 with media)
59. Associates (`ASSO` with `RELA`): godparents, witnesses
60. Aliases (`ALIA`)
61. Physical description (`DSCR`)
62. Number of children (`NCHI`)
63. Number of marriages (`NMR`)
64. Possessions (`PROP`)
65. Caste (`CAST`)
66. Identification number (`IDNO`)
67. Social security number (`SSN`)
68. Phonetic name (`FONE`)
69. Romanized name (`ROMN`)
70. Exporting software name and version (`HEAD` / `SOUR` / `NAME`, `VERS`)
71. Export date (`HEAD` / `DATE`)
72. File language (`HEAD` / `LANG`)
73. Place hierarchy (`HEAD` / `PLAC` / `FORM`)
74. Submitter (`SUBM`)
75. Last change date (`CHAN`)
76. Unique identifiers (`UID`, `_UID`)
77. Record identifiers (`REFN`, `RIN`)
78. Married surname custom tag (`_MARNM`)
79. UTF-16 files
80. ANSEL character encoding
81. Julian calendar (`@#DJULIAN@`)
82. Hebrew calendar (`@#DHEBREW@`)
