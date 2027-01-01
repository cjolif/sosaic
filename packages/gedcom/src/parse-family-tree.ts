import type {
  Family,
  FamilyTree,
  GedcomHeader,
  Individual,
  LifeEvent,
  PersonalName,
  Sex,
} from './family-tree.js';
import { type GedcomStructure, parseGedcomRecords } from './gedcom-structure.js';

const UNKNOWN_NAME = 'Unknown';

function child(node: GedcomStructure, tag: string): GedcomStructure | undefined {
  return node.children.find((candidate) => candidate.tag === tag);
}

function childValue(node: GedcomStructure | undefined, tag: string): string | undefined {
  return node && child(node, tag)?.value;
}

function childValues(node: GedcomStructure, tag: string): string[] {
  return node.children
    .filter((candidate) => candidate.tag === tag)
    .flatMap((candidate) => (candidate.value === undefined ? [] : [candidate.value]));
}

function nonEmpty(value: string | undefined): string | undefined {
  return value === '' ? undefined : value;
}

function optional<K extends string, V>(key: K, value: V | undefined): Partial<Record<K, V>> {
  return value === undefined ? {} : ({ [key]: value } as Record<K, V>);
}

function toLifeEvent(node: GedcomStructure | undefined): LifeEvent | undefined {
  if (!node) {
    return undefined;
  }
  return {
    ...optional('date', childValue(node, 'DATE')),
    ...optional('place', childValue(node, 'PLAC')),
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

function toSex(value: string | undefined): Sex {
  const normalized = value?.trim().toUpperCase();
  return normalized === 'M' || normalized === 'F' || normalized === 'X' ? normalized : 'U';
}

function toIndividual(node: GedcomStructure & { xref: string }): Individual {
  return {
    id: node.xref,
    name: toPersonalName(child(node, 'NAME')),
    sex: toSex(childValue(node, 'SEX')),
    ...optional('birth', toLifeEvent(child(node, 'BIRT'))),
    ...optional('death', toLifeEvent(child(node, 'DEAT'))),
    notes: childValues(node, 'NOTE'),
    childInFamilyIds: childValues(node, 'FAMC'),
    spouseInFamilyIds: childValues(node, 'FAMS'),
  };
}

function toFamily(node: GedcomStructure & { xref: string }): Family {
  return {
    id: node.xref,
    ...optional('husbandId', childValue(node, 'HUSB')),
    ...optional('wifeId', childValue(node, 'WIFE')),
    childIds: childValues(node, 'CHIL'),
    ...optional('marriage', toLifeEvent(child(node, 'MARR'))),
  };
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
  return {
    header: toHeader(headerNode),
    individuals: identified.filter((record) => record.tag === 'INDI').map(toIndividual),
    families: identified.filter((record) => record.tag === 'FAM').map(toFamily),
  };
}
