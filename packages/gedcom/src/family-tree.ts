export type Sex = 'M' | 'F' | 'X' | 'U';

export interface LifeEvent {
  /** GEDCOM date phrase kept verbatim (e.g. "ABT 1895", "BET 1900 AND 1910"). */
  readonly date?: string;
  readonly place?: string;
}

export interface PersonalName {
  readonly full: string;
  readonly given?: string;
  readonly surname?: string;
}

export interface Individual {
  readonly id: string;
  readonly name: PersonalName;
  readonly sex: Sex;
  readonly birth?: LifeEvent;
  readonly death?: LifeEvent;
  readonly notes: readonly string[];
  /** Families in which the individual is a child (FAMC). */
  readonly childInFamilyIds: readonly string[];
  /** Families in which the individual is a spouse (FAMS). */
  readonly spouseInFamilyIds: readonly string[];
}

export interface Family {
  readonly id: string;
  readonly husbandId?: string;
  readonly wifeId?: string;
  readonly childIds: readonly string[];
  readonly marriage?: LifeEvent;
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
