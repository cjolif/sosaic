import type { Family, FamilyTree, Filiation, Individual } from '@sosaic/gedcom';

export interface Parent {
  readonly individual: Individual;
  readonly filiation: Filiation;
}

export interface Relatives {
  readonly parents: readonly Parent[];
  readonly spouses: readonly Individual[];
  readonly children: readonly Individual[];
}

/** Resolves the cross-references of a family tree for navigation. */
export class FamilyTreeIndex {
  private readonly individualsById: ReadonlyMap<string, Individual>;
  private readonly familiesById: ReadonlyMap<string, Family>;

  constructor(readonly familyTree: FamilyTree) {
    this.individualsById = new Map(
      familyTree.individuals.map((individual) => [individual.id, individual]),
    );
    this.familiesById = new Map(familyTree.families.map((family) => [family.id, family]));
  }

  individual(id: string): Individual | undefined {
    return this.individualsById.get(id);
  }

  relativesOf(individual: Individual): Relatives {
    const families = (ids: readonly string[]) =>
      ids.flatMap((id) => this.familiesById.get(id) ?? []);
    const individuals = (ids: readonly (string | undefined)[]) =>
      ids.flatMap((id) => (id === undefined ? [] : (this.individualsById.get(id) ?? [])));

    const spouseFamilies = families(individual.spouseInFamilyIds);

    return {
      parents: individual.childInFamilies.flatMap(({ familyId, filiation }) => {
        const family = this.familiesById.get(familyId);
        return family
          ? individuals([family.husbandId, family.wifeId]).map((parent) => ({
              individual: parent,
              filiation,
            }))
          : [];
      }),
      spouses: individuals(
        spouseFamilies
          .flatMap((family) => [family.husbandId, family.wifeId])
          .filter((id) => id !== individual.id),
      ),
      children: individuals(spouseFamilies.flatMap((family) => family.childIds)),
    };
  }
}
