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

export interface LifeEvent {
  readonly type: LifeEventType;
  readonly date?: EventDate;
  readonly place?: string;
  /** What the event is about when its type is not enough, e.g. the occupation ("Printer"). */
  readonly description?: string;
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

export interface ChildInFamily {
  readonly familyId: string;
  readonly filiation: Filiation;
}

export interface Individual {
  readonly id: string;
  readonly name: PersonalName;
  readonly sex: Sex;
  /** In the order of the GEDCOM file. */
  readonly events: readonly LifeEvent[];
  readonly notes: readonly string[];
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
}
