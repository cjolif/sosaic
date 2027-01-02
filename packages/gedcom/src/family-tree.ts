export type Sex = 'M' | 'F' | 'X' | 'U';

/** A day of the Gregorian calendar, possibly partial: "1890", "MAR 1890" or "12 MAR 1890". */
export interface CalendarDate {
  readonly year: number;
  /** 1 to 12. */
  readonly month?: number;
  readonly day?: number;
}

/**
 * When a life event happened. `text` is the date as written in the GEDCOM file; forms Sosaic does
 * not interpret yet (dual years, date phrases, other calendars) are `unparsed`.
 */
export type EventDate =
  | {
      readonly kind:
        'exact' | 'about' | 'calculated' | 'estimated' | 'before' | 'after' | 'from' | 'to';
      readonly text: string;
      readonly date: CalendarDate;
    }
  | {
      /** `between`: BET … AND, the event happened once in the range. `fromTo`: FROM … TO, it lasted. */
      readonly kind: 'between' | 'fromTo';
      readonly text: string;
      readonly start: CalendarDate;
      readonly end: CalendarDate;
    }
  | { readonly kind: 'unparsed'; readonly text: string };

export type LifeEventType =
  | 'birth'
  | 'baptism'
  | 'christening'
  | 'death'
  | 'burial'
  | 'occupation'
  | 'residence'
  | 'marriage';

/** How reliable a source is for what it is cited for (GEDCOM QUAY), from the least reliable. */
export const CITATION_QUALITIES = ['unreliable', 'questionable', 'secondary', 'primary'] as const;

export type CitationQuality = (typeof CITATION_QUALITIES)[number];

/** Refers to the source of some information: a source record, or a source described in place. */
export type SourceCitation = ({ readonly sourceId: string } | { readonly description: string }) & {
  /** Where to look in the source, e.g. "p. 12, entry 3". */
  readonly page?: string;
  readonly quality?: CitationQuality;
};

export interface LifeEvent {
  readonly type: LifeEventType;
  readonly date?: EventDate;
  readonly place?: string;
  /** What the event is about when its type is not enough, e.g. the occupation ("Printer"). */
  readonly description?: string;
  /** Left out when the event cites no source. */
  readonly sourceCitations?: readonly SourceCitation[];
}

export interface PersonalName {
  readonly full: string;
  readonly given?: string;
  readonly surname?: string;
}

/**
 * How a child relates to the parents of a family (GEDCOM PEDI). `unknown` when the file does not
 * say, which most software does for birth children; `other` for values GEDCOM does not define.
 */
export type Filiation = 'birth' | 'adopted' | 'foster' | 'sealing' | 'other' | 'unknown';

/** How sure the relation between a child and the parents of a family is (GEDCOM STAT). */
export type FiliationStatus = 'challenged' | 'disproven' | 'proven';

export interface ChildInFamily {
  readonly familyId: string;
  readonly filiation: Filiation;
  readonly status?: FiliationStatus;
}

export interface Individual {
  readonly id: string;
  readonly name: PersonalName;
  readonly sex: Sex;
  /** In the order of the GEDCOM file. */
  readonly events: readonly LifeEvent[];
  readonly notes: readonly string[];
  /** Sources of the individual as a whole; life events have their own. */
  readonly sourceCitations: readonly SourceCitation[];
  /** Families in which the individual is a child (FAMC). */
  readonly childInFamilies: readonly ChildInFamily[];
  /** Families in which the individual is a spouse (FAMS). */
  readonly spouseInFamilyIds: readonly string[];
}

export interface Family {
  readonly id: string;
  readonly husbandId?: string;
  readonly wifeId?: string;
  readonly childIds: readonly string[];
  /** In the order of the GEDCOM file. */
  readonly events: readonly LifeEvent[];
  /** Sources of the family as a whole; life events have their own. */
  readonly sourceCitations: readonly SourceCitation[];
}

/** Where a repository keeps a source. */
export interface SourceLocation {
  readonly repositoryId: string;
  readonly callNumber?: string;
}

/** A book, register, census… that information comes from. */
export interface Source {
  readonly id: string;
  readonly title?: string;
  readonly author?: string;
  readonly publication?: string;
  readonly locations: readonly SourceLocation[];
}

/** An archive or library holding sources. */
export interface Repository {
  readonly id: string;
  readonly name?: string;
}

export interface GedcomHeader {
  readonly gedcomVersion?: string;
  readonly sourceSystem?: string;
  readonly characterSet?: string;
}

export interface FamilyTree {
  readonly header: GedcomHeader;
  readonly individuals: readonly Individual[];
  readonly families: readonly Family[];
  readonly sources: readonly Source[];
  readonly repositories: readonly Repository[];
}
