import type { FamilyLinks } from './family-links';
import { findLoop } from './find-loop';

/** Individuals linked by marriage, spouses next to each other. They share a generation. */
export interface SpouseGroup {
  readonly memberIds: readonly string[];
  /** 1 is the youngest generation among related individuals. */
  readonly generation: number;
}

interface GroupNode {
  readonly memberIds: readonly string[];
  readonly parents: Set<GroupNode>;
  readonly children: Set<GroupNode>;
  /** Number of generations known above and below. */
  depth: number;
  height: number;
  /** Position among all groups, parents first. */
  rank: number;
  /** Counted from the oldest to the youngest until the groups are returned. */
  generation: number | undefined;
}

/**
 * Assigns a generation to every individual and returns one list of spouse groups per set of
 * related individuals.
 *
 * Parents always come after their children, and right after them whenever possible. When an
 * ancestor is reached through paths of different lengths, the longest one sets the generation and
 * the shorter one skips generations, as close to that ancestor as possible.
 */
export function assignGenerations(
  individualIds: readonly string[],
  families: readonly FamilyLinks[],
): readonly (readonly SpouseGroup[])[] {
  const groups = parentsFirst(groupSpouses(individualIds, families));
  measure(groups);

  return groups
    .toSorted((a, b) => b.depth - a.depth)
    .flatMap((group) => (group.generation === undefined ? [settleRelated(group)] : []));
}

function groupSpouses(
  individualIds: readonly string[],
  families: readonly FamilyLinks[],
): readonly GroupNode[] {
  const marriages = new Set(families.filter(({ parentIds }) => parentIds.length > 1));

  for (;;) {
    const groups = buildGroups(individualIds, families, marriages);
    const loop = findLoop(groups, (group) => group.parents);
    if (!loop) {
      return groups;
    }
    // Some marriages contradict the generations, e.g. with a descendant: these spouses cannot
    // share a generation.
    const loopMemberIds = new Set(loop.flatMap(({ memberIds }) => memberIds));
    const marriage = [...marriages].findLast(({ parentIds }) =>
      parentIds.some((id) => loopMemberIds.has(id)),
    );
    if (!marriage) {
      throw new Error('Family links must not contain ancestry loops');
    }
    marriages.delete(marriage);
  }
}

function buildGroups(
  individualIds: readonly string[],
  families: readonly FamilyLinks[],
  marriages: ReadonlySet<FamilyLinks>,
): readonly GroupNode[] {
  const spouseIds = new Map<string, Set<string>>(individualIds.map((id) => [id, new Set()]));
  for (const { parentIds } of marriages) {
    for (const id of parentIds) {
      for (const spouseId of parentIds.filter((other) => other !== id)) {
        spouseIds.get(id)?.add(spouseId);
      }
    }
  }

  const groupOf = new Map<string, GroupNode>();
  const groups: GroupNode[] = [];
  // Starting from individuals with the fewest spouses puts someone married twice between them.
  const bySpouseCount = individualIds.toSorted(
    (a, b) => (spouseIds.get(a)?.size ?? 0) - (spouseIds.get(b)?.size ?? 0),
  );
  for (const startId of bySpouseCount) {
    if (groupOf.has(startId)) {
      continue;
    }
    const memberIds = new Set<string>();
    const pending = [startId];
    for (let id = pending.pop(); id !== undefined; id = pending.pop()) {
      if (!memberIds.has(id)) {
        memberIds.add(id);
        pending.push(...(spouseIds.get(id) ?? []));
      }
    }
    const group: GroupNode = {
      memberIds: [...memberIds],
      parents: new Set(),
      children: new Set(),
      depth: 0,
      height: 0,
      rank: 0,
      generation: undefined,
    };
    groups.push(group);
    for (const id of memberIds) {
      groupOf.set(id, group);
    }
  }

  const groupsOf = (ids: readonly string[]) => ids.flatMap((id) => groupOf.get(id) ?? []);
  for (const { parentIds, childIds } of families) {
    for (const parent of groupsOf(parentIds)) {
      for (const child of groupsOf(childIds)) {
        parent.children.add(child);
        child.parents.add(parent);
      }
    }
  }
  return groups;
}

function parentsFirst(groups: readonly GroupNode[]): readonly GroupNode[] {
  const remainingParents = new Map(groups.map((group) => [group, group.parents.size]));
  const ordered = groups.filter(({ parents }) => parents.size === 0);
  // The list grows while it is iterated.
  for (const group of ordered) {
    for (const child of group.children) {
      const remaining = (remainingParents.get(child) ?? 0) - 1;
      remainingParents.set(child, remaining);
      if (remaining === 0) {
        ordered.push(child);
      }
    }
  }
  return ordered;
}

function measure(groups: readonly GroupNode[]): void {
  for (const [rank, group] of groups.entries()) {
    group.rank = rank;
    for (const child of group.children) {
      child.depth = Math.max(child.depth, group.depth + 1);
    }
  }
  for (const group of groups.toReversed()) {
    for (const parent of group.parents) {
      parent.height = Math.max(parent.height, group.height + 1);
    }
  }
}

/** Assigns the generations of a group and of everyone related to it. */
function settleRelated(youngest: GroupNode): readonly SpouseGroup[] {
  const settled = settleLineage(youngest);
  // The list grows while it is iterated.
  for (const group of settled) {
    for (const child of group.children) {
      if (child.generation === undefined) {
        settled.push(...settleLineage(youngestDescendant(child)));
      }
    }
  }

  const last = settled.reduce(
    (maximum, { generation = 0 }) => Math.max(maximum, generation),
    -Infinity,
  );
  return settled.map(({ memberIds, generation = 0 }) => ({
    memberIds,
    generation: last - generation + 1,
  }));
}

function youngestDescendant(group: GroupNode): GroupNode {
  let current = group;
  for (;;) {
    const next = [...current.children].find(({ height }) => height === current.height - 1);
    if (!next) {
      return current;
    }
    current = next;
  }
}

/**
 * Assigns the generations of a group and its ancestors, counting back from the group.
 *
 * Settled groups always have settled ancestors, so the new generations only have to come after
 * those of the settled parents they meet.
 */
function settleLineage(youngest: GroupNode): GroupNode[] {
  const distances = new Map([[youngest, 0]]);
  for (const group of distances.keys()) {
    for (const parent of group.parents) {
      if (parent.generation === undefined) {
        distances.set(parent, 0);
      }
    }
  }

  const lineage = [...distances.keys()].sort((a, b) => b.rank - a.rank);
  let youngestGeneration = -Infinity;
  for (const group of lineage) {
    const parentDistance = (distances.get(group) ?? 0) + 1;
    for (const parent of group.parents) {
      if (parent.generation === undefined) {
        distances.set(parent, Math.max(distances.get(parent) ?? 0, parentDistance));
      } else {
        youngestGeneration = Math.max(youngestGeneration, parent.generation + parentDistance);
      }
    }
  }

  const reference = youngestGeneration === -Infinity ? 0 : youngestGeneration;
  for (const group of lineage) {
    group.generation = reference - (distances.get(group) ?? 0);
  }
  return lineage;
}
