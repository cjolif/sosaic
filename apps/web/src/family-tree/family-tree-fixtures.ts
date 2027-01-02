import type { FamilyTree, Individual } from '@sosaic/gedcom';

/** A family written as its husband, wife and children. */
export type FamilyFixture = readonly [
  husbandId: string | undefined,
  wifeId: string | undefined,
  ...childIds: string[],
];

/** Builds a family tree from its families; `otherIds` adds individuals without family. */
export function familyTreeOf(
  families: readonly FamilyFixture[],
  otherIds: readonly string[] = [],
): FamilyTree {
  const ids = new Set([...families.flat().filter((id) => id !== undefined), ...otherIds]);
  const familyIds = (isMember: (family: FamilyFixture) => boolean) =>
    families.flatMap((family, index) => (isMember(family) ? [`F${index + 1}`] : []));

  return {
    header: {},
    individuals: [...ids].map((id): Individual => ({
      id,
      name: { full: id },
      sex: 'U',
      events: [],
      notes: [],
      sourceCitations: [],
      childInFamilies: familyIds(([, , ...childIds]) => childIds.includes(id)).map((familyId) => ({
        familyId,
        filiation: 'unknown',
      })),
      spouseInFamilyIds: familyIds(([husbandId, wifeId]) => husbandId === id || wifeId === id),
    })),
    families: families.map(([husbandId, wifeId, ...childIds], index) => ({
      id: `F${index + 1}`,
      ...(husbandId === undefined ? {} : { husbandId }),
      ...(wifeId === undefined ? {} : { wifeId }),
      childIds,
      events: [],
      sourceCitations: [],
    })),
    sources: [],
    repositories: [],
  };
}
