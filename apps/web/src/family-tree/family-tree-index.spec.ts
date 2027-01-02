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
      events: [{ type: 'marriage', sourceCitations: [{ sourceId: '@S1@', page: 'p. 3' }] }],
      sourceCitations: [{ description: 'Family papers' }],
    },
    {
      id: '@F2@',
      wifeId: '@ADOPTIVE_MOTHER@',
      childIds: ['@CHILD@'],
      events: [],
      sourceCitations: [{ description: 'Court record' }],
    },
  ],
  sources: [
    {
      id: '@S1@',
      title: 'Parish register',
      locations: [
        { repositoryId: '@R1@', callNumber: '4E 12' },
        { repositoryId: '@MISSING@', callNumber: '1' },
      ],
    },
  ],
  repositories: [{ id: '@R1@', name: 'City archives' }],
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
    expect(names(relatives.children.map(({ individual: child }) => child))).toEqual(['@CHILD@']);
  });

  it('gives the status of a filiation to the parents and to the child', () => {
    const child = individual('@CHILD@', {
      childInFamilies: [{ familyId: '@F2@', filiation: 'unknown', status: 'disproven' }],
    });
    const disproven = new FamilyTreeIndex({
      ...familyTree,
      individuals: [...familyTree.individuals.filter(({ id }) => id !== '@CHILD@'), child],
    });
    const mother = disproven.individual('@ADOPTIVE_MOTHER@');
    if (!mother) throw new Error('fixture');

    expect(disproven.relativesOf(child).parents).toMatchObject([{ status: 'disproven' }]);
    expect(disproven.relativesOf(mother).children).toEqual([
      { individual: child, status: 'disproven' },
    ]);
  });

  describe('cited sources', () => {
    const parishRegister = {
      source: familyTree.sources[0],
      locations: [{ repository: { id: '@R1@', name: 'City archives' }, callNumber: '4E 12' }],
    };

    it('resolves the sources of an individual and their life events, with their repositories', () => {
      const cited = index.citedSourcesOf(
        individual('@I@', {
          sourceCitations: [{ sourceId: '@S1@' }],
          events: [{ type: 'birth', sourceCitations: [{ description: 'Diary', page: 'p. 1' }] }],
        }),
      );

      expect(cited).toEqual([
        {
          ...parishRegister,
          citation: { sourceId: '@S1@' },
          subjects: [{ of: 'individual' }],
        },
        {
          locations: [],
          citation: { description: 'Diary', page: 'p. 1' },
          subjects: [{ of: 'individual', event: 'birth' }],
        },
      ]);
    });

    it('resolves the sources of the families of a spouse', () => {
      const mother = index.individual('@MOTHER@');
      const father = index.individual('@FATHER@');
      const adoptiveMother = index.individual('@ADOPTIVE_MOTHER@');
      if (!mother || !father || !adoptiveMother) throw new Error('fixture');

      expect(index.citedSourcesOf(father)).toEqual([
        {
          locations: [],
          citation: { description: 'Family papers' },
          subjects: [{ of: 'family', spouse: mother }],
        },
        {
          ...parishRegister,
          citation: { sourceId: '@S1@', page: 'p. 3' },
          subjects: [{ of: 'family', event: 'marriage', spouse: mother }],
        },
      ]);
      expect(index.citedSourcesOf(adoptiveMother)).toMatchObject([
        { subjects: [{ of: 'family' }] },
      ]);
    });

    it('groups what cites the same page of a source', () => {
      const birth = { sourceId: '@S1@', page: 'p. 1' };
      const cited = index.citedSourcesOf(
        individual('@I@', {
          events: [
            { type: 'birth', sourceCitations: [birth] },
            { type: 'baptism', sourceCitations: [birth] },
            { type: 'death', sourceCitations: [{ sourceId: '@S1@', page: 'p. 2' }] },
          ],
        }),
      );

      expect(
        cited.map(({ citation, subjects }) => [citation.page, subjects.map(({ event }) => event)]),
      ).toEqual([
        ['p. 1', ['birth', 'baptism']],
        ['p. 2', ['death']],
      ]);
    });

    it('keeps the same page apart when it is cited with different qualities', () => {
      const page = { sourceId: '@S1@', page: 'p. 1' };
      const cited = index.citedSourcesOf(
        individual('@I@', {
          events: [
            { type: 'birth', sourceCitations: [{ ...page, quality: 'primary' }] },
            { type: 'death', sourceCitations: [{ ...page, quality: 'questionable' }] },
          ],
        }),
      );

      expect(cited.map(({ citation }) => citation.quality)).toEqual(['primary', 'questionable']);
    });

    it('ignores references to missing sources', () => {
      expect(
        index.citedSourcesOf(individual('@I@', { sourceCitations: [{ sourceId: '@MISSING@' }] })),
      ).toEqual([]);
    });
  });
});
