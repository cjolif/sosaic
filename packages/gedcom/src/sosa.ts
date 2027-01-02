import { compareCalendarDates, eventDateSortKey } from './event-date-order.js';
import type { CalendarDate, FamilyTree, Individual } from './family-tree.js';
import { datedBirth } from './vital-events.js';

/**
 * Keeps the work bounded when many marriages between relatives multiply the paths to the same
 * ancestors; the smallest numbers are kept.
 */
export const MAX_SOSA_NUMBERS_PER_INDIVIDUAL = 1000;

/** Sosa numbers of an individual's ancestors, by individual id, in increasing order. */
export type SosaNumbers = ReadonlyMap<string, readonly bigint[]>;

interface BirthParents {
  readonly familyId: string;
  readonly fatherId?: string;
  readonly motherId?: string;
}

/**
 * Parents of each individual in the Sosa sense: the partners of their first birth family. Adoptive,
 * foster, sealing and disproven families are left out; a family with unknown filiation counts as birth.
 */
function birthParentsById({ individuals, families }: FamilyTree): Map<string, BirthParents> {
  const individualIds = new Set(individuals.map(({ id }) => id));
  const familiesById = new Map(families.map((family) => [family.id, family]));
  const existing = (id: string | undefined) =>
    id !== undefined && individualIds.has(id) ? id : undefined;

  return new Map(
    individuals.flatMap(({ id, childInFamilies }) => {
      const family = childInFamilies
        .filter(
          ({ filiation, status }) =>
            (filiation === 'birth' || filiation === 'unknown') && status !== 'disproven',
        )
        .map(({ familyId }) => familiesById.get(familyId))
        .find((candidate) => candidate !== undefined);
      if (!family) {
        return [];
      }
      const fatherId = existing(family.husbandId);
      const motherId = existing(family.wifeId);
      return [
        [
          id,
          {
            familyId: family.id,
            ...(fatherId !== undefined && { fatherId }),
            ...(motherId !== undefined && { motherId }),
          },
        ],
      ];
    }),
  );
}

function parentIds(parents: BirthParents | undefined): string[] {
  return [parents?.fatherId, parents?.motherId].filter((id) => id !== undefined);
}

/**
 * Drops the parent links that make an individual their own ancestor, which only invalid files do,
 * so that the ancestry of the root can be walked without looping.
 */
function withoutLoops(rootId: string, parents: Map<string, BirthParents>): void {
  const done = new Set<string>();
  const onPath = new Set<string>([rootId]);
  // An explicit stack, because recursion could overflow on very deep family trees.
  const path = [{ id: rootId, next: parentIds(parents.get(rootId)).values() }];

  for (let current = path.at(-1); current; current = path.at(-1)) {
    const { value: parentId, done: exhausted } = current.next.next();
    if (exhausted) {
      path.pop();
      onPath.delete(current.id);
      done.add(current.id);
    } else if (onPath.has(parentId)) {
      const currentParents = parents.get(current.id);
      if (currentParents) {
        const { familyId, fatherId, motherId } = currentParents;
        parents.set(current.id, {
          familyId,
          ...(fatherId !== parentId && fatherId !== undefined && { fatherId }),
          ...(motherId !== parentId && motherId !== undefined && { motherId }),
        });
      }
    } else if (!done.has(parentId)) {
      onPath.add(parentId);
      path.push({ id: parentId, next: parentIds(parents.get(parentId)).values() });
    }
  }
}

/** Returns an individual and their ancestors. */
function withAncestors(
  individualId: string,
  parents: ReadonlyMap<string, BirthParents>,
): ReadonlySet<string> {
  const ids = new Set([individualId]);
  // The set grows while it is iterated.
  for (const id of ids) {
    for (const parentId of parentIds(parents.get(id))) {
      ids.add(parentId);
    }
  }
  return ids;
}

/** Children of each individual, among the given individuals. */
function childIdsAmong(
  ids: ReadonlySet<string>,
  parents: ReadonlyMap<string, BirthParents>,
): ReadonlyMap<string, readonly string[]> {
  const childIdsOf = new Map<string, string[]>();
  for (const id of ids) {
    for (const parentId of parentIds(parents.get(id))) {
      childIdsOf.set(parentId, [...(childIdsOf.get(parentId) ?? []), id]);
    }
  }
  return childIdsOf;
}

/**
 * Numbers the ancestors of the root individual: the root is 1, the father of n is 2n and the
 * mother 2n + 1. An ancestor reached through several lines (pedigree collapse) gets one number per
 * line.
 */
export function computeSosaNumbers(familyTree: FamilyTree, rootId: string): SosaNumbers {
  const numbers = new Map<string, bigint[]>();
  if (!familyTree.individuals.some(({ id }) => id === rootId)) {
    return numbers;
  }
  const parents = birthParentsById(familyTree);
  withoutLoops(rootId, parents);

  // Breadth first, numbers come in increasing order. The loop also visits the entries it pushes.
  const queue: { id: string; sosa: bigint }[] = [{ id: rootId, sosa: 1n }];
  for (const { id, sosa } of queue) {
    const known = numbers.get(id) ?? [];
    if (known.length >= MAX_SOSA_NUMBERS_PER_INDIVIDUAL) {
      continue;
    }
    known.push(sosa);
    numbers.set(id, known);
    const { fatherId, motherId } = parents.get(id) ?? {};
    if (fatherId !== undefined) {
      queue.push({ id: fatherId, sosa: 2n * sosa });
    }
    if (motherId !== undefined) {
      queue.push({ id: motherId, sosa: 2n * sosa + 1n });
    }
  }
  return numbers;
}

/** Where the lines of descent of a root individual meet (pedigree collapse). */
export interface PedigreeCollapse {
  /** Ancestors with at least two children among the ancestors of the root: lines meet there. */
  readonly meetingPointIds: ReadonlySet<string>;
  /**
   * The meeting points and the individuals on the lines linking them to the root, the root
   * included. Empty when the root descends from every ancestor through a single line.
   */
  readonly individualIds: ReadonlySet<string>;
}

/**
 * Finds the ancestors a root individual descends from through several lines, and these lines.
 * The ancestors of a meeting point are reached through several lines too, but only through that
 * meeting point: they are not meeting points themselves, unless another line reaches them.
 */
export function findPedigreeCollapse(familyTree: FamilyTree, rootId: string): PedigreeCollapse {
  if (!familyTree.individuals.some(({ id }) => id === rootId)) {
    return { meetingPointIds: new Set(), individualIds: new Set() };
  }
  const parents = birthParentsById(familyTree);
  withoutLoops(rootId, parents);

  const childIdsOf = childIdsAmong(withAncestors(rootId, parents), parents);
  const meetingPointIds = new Set(
    [...childIdsOf].flatMap(([id, childIds]) => (childIds.length > 1 ? [id] : [])),
  );
  const individualIds = new Set(meetingPointIds);
  for (const id of individualIds) {
    for (const childId of childIdsOf.get(id) ?? []) {
      individualIds.add(childId);
    }
  }
  return { meetingPointIds, individualIds };
}

/** Links an individual to one of their birth parents. */
export interface ParentLink {
  readonly familyId: string;
  readonly parentId: string;
  readonly childId: string;
}

/**
 * Finds the lines of descent linking an individual to the Sosa root. They come down from the
 * individual to the root for an ancestor of the root, and from their nearest common ancestors to
 * both otherwise. Empty when they have no common ancestor, e.g. for a spouse.
 */
export function findPathToSosaRoot(
  familyTree: FamilyTree,
  rootId: string,
  individualId: string,
): readonly ParentLink[] {
  const parents = birthParentsById(familyTree);
  withoutLoops(rootId, parents);
  withoutLoops(individualId, parents);

  const rootLineage = withAncestors(rootId, parents);
  const individualLineage = withAncestors(individualId, parents);
  const commonAncestorIds = new Set([...rootLineage].filter((id) => individualLineage.has(id)));
  // The ancestors of a common ancestor are common too, but further away.
  const furtherIds = new Set(childIdsAmong(commonAncestorIds, parents).keys());
  const childIdsOf = childIdsAmong(new Set([...rootLineage, ...individualLineage]), parents);

  const path: ParentLink[] = [];
  const reached = new Set([...commonAncestorIds].filter((id) => !furtherIds.has(id)));
  // The set grows while it is iterated.
  for (const parentId of reached) {
    for (const childId of childIdsOf.get(parentId) ?? []) {
      const familyId = parents.get(childId)?.familyId;
      if (familyId !== undefined) {
        path.push({ familyId, parentId, childId });
        reached.add(childId);
      }
    }
  }
  return path;
}

/** Generation of a Sosa number: 1 for the root, 2 for the parents, 3 for the grandparents… */
export function sosaGeneration(sosa: bigint): number {
  return sosa.toString(2).length;
}

/**
 * The individual born most recently, the usual root of a Sosa numbering, or undefined when no
 * birth is dated. Ties go to the first individual in the file.
 */
export function mostRecentlyBorn({ individuals }: FamilyTree): Individual | undefined {
  let youngest: { individual: Individual; birth: CalendarDate } | undefined;
  for (const individual of individuals) {
    const date = datedBirth(individual)?.date;
    const birth = date && eventDateSortKey(date);
    if (birth && (!youngest || compareCalendarDates(birth, youngest.birth) > 0)) {
      youngest = { individual, birth };
    }
  }
  return youngest?.individual;
}
