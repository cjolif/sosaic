import {
  CITATION_QUALITIES,
  type ChildInFamily,
  type CitationQuality,
  type Family,
  type FamilyTree,
  type Filiation,
  type FiliationStatus,
  type GedcomHeader,
  type Individual,
  type LifeEvent,
  type LifeEventType,
  type PersonalName,
  type Repository,
  type Sex,
  type Source,
  type SourceCitation,
  type SourceLocation,
} from './family-tree.js';
import { type GedcomStructure, parseGedcomRecords } from './gedcom-structure.js';
import { parseEventDate } from './parse-event-date.js';

const UNKNOWN_NAME = 'Unknown';

function child(node: GedcomStructure, tag: string): GedcomStructure | undefined {
  return node.children.find((candidate) => candidate.tag === tag);
}

function childValue(node: GedcomStructure | undefined, tag: string): string | undefined {
  return node && child(node, tag)?.value;
}

function childPointer(node: GedcomStructure, tag: string): string | undefined {
  return child(node, tag)?.pointer;
}

function childPointers(node: GedcomStructure, tag: string): string[] {
  return node.children
    .filter((candidate) => candidate.tag === tag)
    .flatMap((candidate) => (candidate.pointer === undefined ? [] : [candidate.pointer]));
}

/** Text of the shared notes (NOTE records, or SNOTE records in GEDCOM 7), by xref. */
type SharedNotes = ReadonlyMap<string, string>;

function toSharedNotes(records: readonly GedcomStructure[]): SharedNotes {
  return new Map(
    records.flatMap((record) =>
      (record.tag === 'NOTE' || record.tag === 'SNOTE') &&
      record.xref !== undefined &&
      record.value !== undefined
        ? [[record.xref, record.value] as const]
        : [],
    ),
  );
}

/** Notes in document order, with references to shared notes replaced by their text. */
function toNotes(node: GedcomStructure, sharedNotes: SharedNotes): string[] {
  return node.children
    .filter((candidate) => candidate.tag === 'NOTE' || candidate.tag === 'SNOTE')
    .flatMap((note) => {
      const text = note.pointer === undefined ? note.value : sharedNotes.get(note.pointer);
      return text === undefined ? [] : [text];
    });
}

function toCitationQuality(value: string | undefined): CitationQuality | undefined {
  return CITATION_QUALITIES.find((_, rating) => String(rating) === value?.trim());
}

function toSourceCitations(node: GedcomStructure): SourceCitation[] {
  return node.children
    .filter(({ tag }) => tag === 'SOUR')
    .flatMap((citation): SourceCitation[] => {
      const details = {
        ...optional('page', childValue(citation, 'PAGE')),
        ...optional('quality', toCitationQuality(childValue(citation, 'QUAY'))),
      };
      if (citation.pointer !== undefined) {
        return [{ sourceId: citation.pointer, ...details }];
      }
      return citation.value === undefined ? [] : [{ description: citation.value, ...details }];
    });
}

function nonEmpty(value: string | undefined): string | undefined {
  return value === '' ? undefined : value;
}

function mapOptional<T, R>(value: T | undefined, map: (value: T) => R): R | undefined {
  return value === undefined ? undefined : map(value);
}

function optional<K extends string, V>(key: K, value: V | undefined): Partial<Record<K, V>> {
  return value === undefined ? {} : ({ [key]: value } as Record<K, V>);
}

const INDIVIDUAL_EVENT_TYPES: Readonly<Record<string, LifeEventType>> = {
  BIRT: 'birth',
  BAPM: 'baptism',
  CHR: 'christening',
  DEAT: 'death',
  BURI: 'burial',
  OCCU: 'occupation',
  RESI: 'residence',
};

const FAMILY_EVENT_TYPES: Readonly<Record<string, LifeEventType>> = {
  MARR: 'marriage',
};

/** Tags whose line value describes the event; other events may carry "Y", meaning it happened. */
const DESCRIBED_EVENT_TAGS = new Set(['OCCU', 'RESI']);

function toLifeEvents(
  node: GedcomStructure,
  types: Readonly<Record<string, LifeEventType>>,
): LifeEvent[] {
  return node.children.flatMap((event) => {
    const type = types[event.tag];
    return type === undefined ? [] : [toLifeEvent(event, type)];
  });
}

function toLifeEvent(node: GedcomStructure, type: LifeEventType): LifeEvent {
  const sourceCitations = toSourceCitations(node);
  return {
    type,
    ...optional('description', DESCRIBED_EVENT_TAGS.has(node.tag) ? node.value : undefined),
    ...optional('date', mapOptional(childValue(node, 'DATE'), parseEventDate)),
    ...optional('place', childValue(node, 'PLAC')),
    ...optional('sourceCitations', sourceCitations.length > 0 ? sourceCitations : undefined),
  };
}

function toPersonalName(nameNode: GedcomStructure | undefined): PersonalName {
  const raw = nameNode?.value;
  if (!nameNode || raw === undefined) {
    return { full: UNKNOWN_NAME };
  }
  // GEDCOM delimits the surname with slashes: "Jean /Martin/ Jr."
  const surnameMatch = /\/([^/]*)\//.exec(raw);
  const given = childValue(nameNode, 'GIVN') ?? raw.split('/')[0]?.trim();
  const surname = childValue(nameNode, 'SURN') ?? surnameMatch?.[1]?.trim();
  const full = raw.replace(/\//g, '').replace(/\s+/g, ' ').trim();
  return {
    full: full === '' ? UNKNOWN_NAME : full,
    ...optional('given', nonEmpty(given)),
    ...optional('surname', nonEmpty(surname)),
  };
}

const FILIATIONS: readonly Filiation[] = ['birth', 'adopted', 'foster', 'sealing'];

function toFiliation(pedigree: string | undefined): Filiation {
  if (pedigree === undefined) {
    return 'unknown';
  }
  const normalized = pedigree.trim().toLowerCase();
  return FILIATIONS.find((filiation) => filiation === normalized) ?? 'other';
}

const FILIATION_STATUSES: readonly FiliationStatus[] = ['challenged', 'disproven', 'proven'];

function toFiliationStatus(value: string | undefined): FiliationStatus | undefined {
  const normalized = value?.trim().toLowerCase();
  return FILIATION_STATUSES.find((status) => status === normalized);
}

function toChildInFamilies(node: GedcomStructure): ChildInFamily[] {
  return node.children
    .filter((candidate) => candidate.tag === 'FAMC')
    .flatMap((famc) =>
      famc.pointer === undefined
        ? []
        : [
            {
              familyId: famc.pointer,
              filiation: toFiliation(childValue(famc, 'PEDI')),
              ...optional('status', toFiliationStatus(childValue(famc, 'STAT'))),
            },
          ],
    );
}

function toSex(value: string | undefined): Sex {
  const normalized = value?.trim().toUpperCase();
  return normalized === 'M' || normalized === 'F' || normalized === 'X' ? normalized : 'U';
}

function toIndividual(
  node: GedcomStructure & { xref: string },
  sharedNotes: SharedNotes,
): Individual {
  return {
    id: node.xref,
    name: toPersonalName(child(node, 'NAME')),
    sex: toSex(childValue(node, 'SEX')),
    events: toLifeEvents(node, INDIVIDUAL_EVENT_TYPES),
    notes: toNotes(node, sharedNotes),
    sourceCitations: toSourceCitations(node),
    childInFamilies: toChildInFamilies(node),
    spouseInFamilyIds: childPointers(node, 'FAMS'),
  };
}

function toFamily(node: GedcomStructure & { xref: string }): Family {
  return {
    id: node.xref,
    ...optional('husbandId', childPointer(node, 'HUSB')),
    ...optional('wifeId', childPointer(node, 'WIFE')),
    childIds: childPointers(node, 'CHIL'),
    events: toLifeEvents(node, FAMILY_EVENT_TYPES),
    sourceCitations: toSourceCitations(node),
  };
}

function toSourceLocations(node: GedcomStructure): SourceLocation[] {
  return node.children
    .filter(({ tag }) => tag === 'REPO')
    .flatMap((location) =>
      location.pointer === undefined
        ? []
        : [
            {
              repositoryId: location.pointer,
              ...optional('callNumber', childValue(location, 'CALN')),
            },
          ],
    );
}

function toSource(node: GedcomStructure & { xref: string }): Source {
  return {
    id: node.xref,
    ...optional('title', childValue(node, 'TITL')),
    ...optional('author', childValue(node, 'AUTH')),
    ...optional('publication', childValue(node, 'PUBL')),
    locations: toSourceLocations(node),
  };
}

function toRepository(node: GedcomStructure & { xref: string }): Repository {
  return { id: node.xref, ...optional('name', childValue(node, 'NAME')) };
}

function toHeader(node: GedcomStructure): GedcomHeader {
  return {
    ...optional('gedcomVersion', childValue(child(node, 'GEDC'), 'VERS')),
    ...optional('sourceSystem', childValue(node, 'SOUR')),
    ...optional('characterSet', childValue(node, 'CHAR')),
  };
}

function hasXref(node: GedcomStructure): node is GedcomStructure & { xref: string } {
  return node.xref !== undefined;
}

export function parseFamilyTree(text: string): FamilyTree {
  const [headerNode, ...records] = parseGedcomRecords(text);
  const identified = records.filter(hasXref);
  const sharedNotes = toSharedNotes(records);
  return {
    header: toHeader(headerNode),
    individuals: identified
      .filter((record) => record.tag === 'INDI')
      .map((record) => toIndividual(record, sharedNotes)),
    families: identified.filter((record) => record.tag === 'FAM').map(toFamily),
    sources: identified.filter((record) => record.tag === 'SOUR').map(toSource),
    repositories: identified.filter((record) => record.tag === 'REPO').map(toRepository),
  };
}
