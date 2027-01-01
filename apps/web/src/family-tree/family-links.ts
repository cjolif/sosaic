import type { FamilyTree } from '@sosaic/gedcom';
import { findLoop } from './find-loop';

/** The parents and children of a family, restricted to individuals that exist. */
export interface FamilyLinks {
  readonly familyId: string;
  readonly parentIds: readonly string[];
  readonly childIds: readonly string[];
}

/**
 * Resolves the families of a family tree, ignoring dangling references. Invalid files can make an
 * individual their own ancestor: the parent-child link closing such a loop is left out.
 */
export function resolveFamilyLinks({ individuals, families }: FamilyTree): readonly FamilyLinks[] {
  const individualIds = new Set(individuals.map(({ id }) => id));
  const existing = (ids: readonly (string | undefined)[]) => [
    ...new Set(ids.filter((id) => id !== undefined && individualIds.has(id))),
  ];

  let links: readonly FamilyLinks[] = families.map((family) => ({
    familyId: family.id,
    parentIds: existing([family.husbandId, family.wifeId]) as string[],
    childIds: existing(family.childIds) as string[],
  }));

  for (;;) {
    const parentIds = parentIdsByChild(links);
    const loop = findLoop(individualIds, (id) => parentIds.get(id) ?? []);
    const [parentId] = loop ?? [];
    const childId = loop?.at(-1);
    if (parentId === undefined || childId === undefined) {
      return links;
    }
    links = links.map((family) =>
      family.parentIds.includes(parentId)
        ? { ...family, childIds: family.childIds.filter((id) => id !== childId) }
        : family,
    );
  }
}

function parentIdsByChild(links: readonly FamilyLinks[]): ReadonlyMap<string, readonly string[]> {
  const parentIdsOf = new Map<string, string[]>();
  for (const { parentIds, childIds } of links) {
    for (const childId of childIds) {
      parentIdsOf.set(childId, [...(parentIdsOf.get(childId) ?? []), ...parentIds]);
    }
  }
  return parentIdsOf;
}
