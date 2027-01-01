import { parse } from 'gedcom';
import { GedcomParseError } from './gedcom-parse-error.js';

/** A GEDCOM structure: one line with its subordinate lines nested as children. */
export interface GedcomStructure {
  readonly tag: string;
  readonly xref?: string;
  /** Text value of the line. */
  readonly value?: string;
  /** Xref of the record the line refers to (e.g. "@F1@" in "1 FAMS @F1@"). */
  readonly pointer?: string;
  readonly children: readonly GedcomStructure[];
}

type AstNode = ReturnType<typeof parse>['children'][number];

const POINTER_PATTERN = /^@[^@\s]+@$/;

function toStructure(node: AstNode): GedcomStructure {
  const xref = node.data?.xref_id;
  let value = node.data?.value;
  let pointer = node.data?.pointer;
  // The gedcom library reads every NOTE value as text, including references to shared notes.
  if (node.type === 'NOTE' && value !== undefined && POINTER_PATTERN.test(value)) {
    pointer = value;
    value = undefined;
  }
  return {
    tag: node.type,
    children: (node.children ?? []).map(toStructure),
    ...(xref !== undefined && { xref }),
    ...(value !== undefined && value !== '' && { value }),
    ...(pointer !== undefined && { pointer }),
  };
}

/** Parses GEDCOM text into its top-level records (HEAD, INDI, FAM, ..., TRLR). */
export function parseGedcomRecords(text: string): [GedcomStructure, ...GedcomStructure[]] {
  let records: GedcomStructure[];
  try {
    records = parse(text.replace(/^\uFEFF/, '')).children.map(toStructure);
  } catch (error) {
    throw new GedcomParseError(error instanceof Error ? error.message : String(error));
  }
  const [header, ...others] = records;
  if (header?.tag !== 'HEAD') {
    throw new GedcomParseError('Not a GEDCOM file: it must start with a HEAD record');
  }
  return [header, ...others];
}
