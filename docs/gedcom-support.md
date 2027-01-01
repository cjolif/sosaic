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

| Tag     | Record                                         | Status | Notes                                            |
| ------- | ---------------------------------------------- | ------ | ------------------------------------------------ |
| `HEAD`  | Header: file metadata                          | 🟡     | See [Header](#header-head)                       |
| `INDI`  | Individual                                     | 🟡     | See [Individual](#individual-indi)               |
| `FAM`   | Family                                         | 🟡     | See [Family](#family-fam)                        |
| `SOUR`  | Source: book, register, census…                | ❌     |                                                  |
| `REPO`  | Repository: archive or library holding sources | ❌     |                                                  |
| `NOTE`  | Shared note, referenced by several records     | ❌     | References show as the raw xref (see priority 1) |
| `SNOTE` | Shared note (GEDCOM 7.0 replacement of `NOTE`) | ❌     |                                                  |
| `OBJE`  | Multimedia object: photo, scan                 | ❌     |                                                  |
| `SUBM`  | Submitter: who produced the file               | ❌     |                                                  |
| `TRLR`  | Trailer: end of file                           | ✅     | Nothing to read                                  |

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
`OBJE`. Sosaic reads only `DATE` (as raw text) and `PLAC` (as a single string).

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

| Tag                          | Meaning                                                  | Status | Notes                            |
| ---------------------------- | -------------------------------------------------------- | ------ | -------------------------------- |
| `NOTE` (inline)              | Note text, including `CONT` / `CONC` continuations       | ✅     |                                  |
| `NOTE @N1@`                  | Reference to a shared note                               | ❌     | Shows `@N1@` instead of the text |
| `SOUR`                       | Source citation, with `PAGE` and `QUAY` (confidence 0–3) | ❌     |                                  |
| `OBJE`                       | Multimedia link                                          | ❌     |                                  |
| `RESN`                       | Restriction: confidential, locked, privacy               | ❌     | Not honoured                     |
| `CHAN`                       | Date of last change                                      | ❌     |                                  |
| `REFN`, `RIN`, `UID`, `_UID` | User, record and unique identifiers                      | ❌     |                                  |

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
| Exact, partial         | `12 MAR 1890`, `MAR 1890`, `1890`           | 🟡     |
| Approximate            | `ABT 1895`, `CAL 1895`, `EST 1895`          | 🟡     |
| Before, after, between | `BEF 1900`, `AFT 1900`, `BET 1900 AND 1910` | 🟡     |
| Period                 | `FROM 1900 TO 1910`                         | 🟡     |
| Dual year              | `11 FEB 1750/51`                            | 🟡     |
| Date phrase            | `(about the war)`, `INT 1900 (…)`           | 🟡     |
| Other calendars        | `@#DJULIAN@`, `@#DFRENCH R@`, `@#DHEBREW@`  | 🟡     |

🟡 for every form: dates are kept and displayed as written, never interpreted, so they cannot be
sorted, compared or used to compute ages.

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

1. Shared note references (`NOTE @N1@`): show the note text instead of `@N1@`
2. Shared notes of GEDCOM 7.0 (`SNOTE`)
3. Exact and partial dates (`12 MAR 1890`, `MAR 1890`, `1890`) interpreted as day, month, year
4. Approximate dates (`ABT`, `CAL`, `EST`)
5. Before and after dates (`BEF`, `AFT`)
6. Date ranges (`BET … AND`)
7. Date periods (`FROM … TO`)
8. Filiation type (`FAMC` / `PEDI`): birth, adopted, foster
9. Baptism (`BAPM`)
10. Christening (`CHR`)
11. Burial (`BURI`)
12. Occupation (`OCCU`)
13. Sosa numbers (ahnentafel) from a chosen root individual
14. Residence (`RESI`)
15. Several names per individual, with their type (`NAME` / `TYPE`: birth, married, also known as)
16. Source records (`SOUR` record: title, author, publication)
17. Source citations on life events (`SOUR` with `PAGE`)
18. Source citations on individuals and families
19. Repositories (`REPO`)
20. Citation quality (`QUAY`)
21. Notes on life events
22. Divorce (`DIV`)
23. Privacy restrictions (`RESN`)
24. Address of an event (`ADDR`)
25. French Republican calendar (`@#DFRENCH R@`)
26. Age at an event (`AGE`)
27. Title of nobility (`TITL`)
28. Surname prefix (`SPFX`: de, van)
29. Name prefix (`NPFX`: Dr.)
30. Name suffix (`NSFX`: Jr.)
31. Nickname (`NICK`)
32. Cremation (`CREM`)
33. Adoption event (`ADOP`)
34. Custom event (`EVEN` with `TYPE`)
35. Custom attribute (`FACT` with `TYPE`)
36. Engagement (`ENGA`)
37. Marriage banns (`MARB`)
38. Marriage contract (`MARC`)
39. Emigration (`EMIG`)
40. Immigration (`IMMI`)
41. Naturalization (`NATU`)
42. Census (`CENS`)
43. Cause of an event (`CAUS`), e.g. cause of death
44. Religion (`RELI`)
45. Education (`EDUC`)
46. Nationality (`NATI`)
47. Will (`WILL`)
48. Probate (`PROB`)
49. Confirmation (`CONF`)
50. First communion (`FCOM`)
51. Ordination (`ORDN`)
52. Bar mitzvah (`BARM`)
53. Bat mitzvah (`BASM`)
54. Blessing (`BLES`)
55. Graduation (`GRAD`)
56. Retirement (`RETI`)
57. Annulment (`ANUL`)
58. Divorce filed (`DIVF`)
59. Marriage licence (`MARL`)
60. Marriage settlement (`MARS`)
61. Dual years (`11 FEB 1750/51`)
62. Date phrases (`INT 1900 (…)`, `(…)`)
63. `@@` escaping in values
64. Multimedia links (`OBJE`)
65. GEDZIP archives (`.gdz`: GEDCOM 7.0 with media)
66. Associates (`ASSO` with `RELA`): godparents, witnesses
67. Aliases (`ALIA`)
68. Physical description (`DSCR`)
69. Number of children (`NCHI`)
70. Number of marriages (`NMR`)
71. Possessions (`PROP`)
72. Caste (`CAST`)
73. Identification number (`IDNO`)
74. Social security number (`SSN`)
75. Phonetic name (`FONE`)
76. Romanized name (`ROMN`)
77. Exporting software name and version (`HEAD` / `SOUR` / `NAME`, `VERS`)
78. Export date (`HEAD` / `DATE`)
79. File language (`HEAD` / `LANG`)
80. Place hierarchy (`HEAD` / `PLAC` / `FORM`)
81. Submitter (`SUBM`)
82. Last change date (`CHAN`)
83. Unique identifiers (`UID`, `_UID`)
84. Record identifiers (`REFN`, `RIN`)
85. Married surname custom tag (`_MARNM`)
86. UTF-16 files
87. ANSEL character encoding
88. Julian calendar (`@#DJULIAN@`)
89. Hebrew calendar (`@#DHEBREW@`)
