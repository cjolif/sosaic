import type { FamilyTree, Individual } from '@sosaic/gedcom';
import { describe, expect, it } from 'vitest';
import { FamilyTreeIndex } from './family-tree-index';

const individual = (id: string, links: Partial<Individual> = {}): Individual => ({
  id,
  name: { full: id },
  sex: 'U',
  events: [],
  notes: [],
  sourceCitations: [],
  childInFamilies: [],
  spouseInFamilyIds: [],
  ...links,
});

const familyTree: FamilyTree = {
  header: {},
  individuals: [
    individual('@FATHER@', { spouseInFamilyIds: ['@F1@'] }),
    individual('@MOTHER@', { spouseInFamilyIds: ['@F1@'] }),
    individual('@CHILD@', {
      childInFamilies: [
        { familyId: '@F1@', filiation: 'birth' },
        { familyId: '@MISSING@', filiation: 'unknown' },
      ],
    }),
    individual('@ADOPTIVE_MOTHER@', { spouseInFamilyIds: ['@F2@'] }),
  ],
  families: [
    {
      id: '@F1@',
      husbandId: '@FATHER@',
      wifeId: '@MOTHER@',
      childIds: ['@CHILD@', '@GHOST@'],
      events: [],
      sourceCitations: [],
    },
    {
      id: '@F2@',
      wifeId: '@ADOPTIVE_MOTHER@',
      childIds: ['@CHILD@'],
      events: [],
      sourceCitations: [],
    },
  ],
  sources: [],
  repositories: [],
};

describe('FamilyTreeIndex', () => {
  const index = new FamilyTreeIndex(familyTree);
  const names = (individuals: readonly Individual[]) => individuals.map(({ id }) => id);

  it('finds an individual by id', () => {
    expect(index.individual('@CHILD@')?.id).toBe('@CHILD@');
    expect(index.individual('@UNKNOWN@')).toBeUndefined();
  });

  it('resolves parents, ignoring dangling references', () => {
    const child = index.individual('@CHILD@');
    if (!child) throw new Error('fixture');
    const relatives = index.relativesOf(child);

    expect(names(relatives.parents.map(({ individual: parent }) => parent))).toEqual([
      '@FATHER@',
      '@MOTHER@',
    ]);
    expect(relatives.spouses).toEqual([]);
  });

  it('gives each parent the filiation of their family', () => {
    const child = index.individual('@CHILD@');
    if (!child) throw new Error('fixture');
    const relatives = index.relativesOf({
      ...child,
      childInFamilies: [...child.childInFamilies, { familyId: '@F2@', filiation: 'adopted' }],
    });

    expect(
      relatives.parents.map(({ individual: parent, filiation }) => [parent.id, filiation]),
    ).toEqual([
      ['@FATHER@', 'birth'],
      ['@MOTHER@', 'birth'],
      ['@ADOPTIVE_MOTHER@', 'adopted'],
    ]);
  });

  it('resolves spouses and children', () => {
    const father = index.individual('@FATHER@');
    if (!father) throw new Error('fixture');
    const relatives = index.relativesOf(father);

    expect(names(relatives.spouses)).toEqual(['@MOTHER@']);
    expect(names(relatives.children)).toEqual(['@CHILD@']);
  });
});
