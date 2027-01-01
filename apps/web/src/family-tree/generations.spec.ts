import { describe, expect, it } from 'vitest';
import { resolveFamilyLinks } from './family-links';
import { type FamilyFixture, familyTreeOf } from './family-tree-fixtures';
import { assignGenerations } from './generations';

function assign(families: readonly FamilyFixture[], otherIds: readonly string[] = []) {
  const familyTree = familyTreeOf(families, otherIds);
  return assignGenerations(
    familyTree.individuals.map(({ id }) => id),
    resolveFamilyLinks(familyTree),
  );
}

function generationsOf(families: readonly FamilyFixture[], otherIds: readonly string[] = []) {
  return Object.fromEntries(
    assign(families, otherIds)
      .flat()
      .flatMap(({ memberIds, generation }) => memberIds.map((id) => [id, generation])),
  );
}

describe('assignGenerations', () => {
  it('numbers generations from the youngest one', () => {
    expect(
      generationsOf([
        ['grandfather', 'grandmother', 'father', 'aunt'],
        ['father', 'mother', 'child'],
      ]),
    ).toEqual({ grandfather: 3, grandmother: 3, father: 2, mother: 2, aunt: 2, child: 1 });
  });

  it('puts the parents of a spouse right after them, however deep the other lineage is', () => {
    expect(
      generationsOf([
        ['a1', undefined, 'a2'],
        ['a2', undefined, 'a3'],
        ['a3', 'wife', 'child'],
        ['father-in-law', undefined, 'wife', 'sister-in-law'],
      ]),
    ).toMatchObject({ a1: 4, a3: 2, wife: 2, 'father-in-law': 3, 'sister-in-law': 2 });
  });

  it('puts an individual married twice between their spouses', () => {
    const [groups] = assign([
      ['husband', 'first wife', 'elder'],
      ['husband', 'second wife', 'younger'],
    ]);

    expect(groups?.find(({ generation }) => generation === 2)?.memberIds).toEqual([
      'first wife',
      'husband',
      'second wife',
    ]);
  });

  it('uses the longest path to a common ancestor and skips generations next to them', () => {
    const generations = generationsOf([
      ['ancestor', undefined, 'h1', 'w1', 'childless'],
      ['h1', undefined, 'h2'],
      ['h2', undefined, 'husband'],
      ['w1', undefined, 'w2'],
      ['w2', undefined, 'w3'],
      ['w3', undefined, 'w4'],
      ['w4', undefined, 'wife'],
      ['husband', 'wife', 'child'],
    ]);

    expect(generations).toEqual({
      ancestor: 7,
      childless: 6,
      w1: 6,
      w2: 5,
      w3: 4,
      w4: 3,
      wife: 2,
      h1: 4,
      h2: 3,
      husband: 2,
      child: 1,
    });
  });

  it('keeps an uncle and niece who married together', () => {
    expect(
      generationsOf([
        ['grandfather', undefined, 'father', 'uncle'],
        ['father', undefined, 'niece'],
        ['uncle', 'niece', 'child'],
      ]),
    ).toEqual({ grandfather: 4, father: 3, uncle: 2, niece: 2, child: 1 });
  });

  it('separates spouses when one descends from the other', () => {
    expect(
      generationsOf([
        ['father', 'mother', 'daughter'],
        ['father', 'daughter', 'child'],
      ]),
    ).toEqual({ father: 3, mother: 3, daughter: 2, child: 1 });
  });

  it('separates spouses when marriages between two families contradict each other', () => {
    const generations = generationsOf([
      ['father', undefined, 'son'],
      [undefined, 'widow', 'daughter'],
      ['son', 'widow'],
      ['father', 'daughter'],
    ]);

    expect(generations).toEqual({ father: 3, son: 2, widow: 2, daughter: 1 });
  });

  it('numbers unrelated individuals separately', () => {
    const unrelated = assign(
      [
        ['a', undefined, 'b'],
        ['c', undefined, 'd'],
      ],
      ['alone'],
    );

    expect(unrelated).toHaveLength(3);
    expect(generationsOf([['a', undefined, 'b']], ['alone'])).toEqual({ a: 2, b: 1, alone: 1 });
  });

  it('survives individuals who are their own ancestor', () => {
    const generations = generationsOf([
      ['a', undefined, 'b'],
      ['b', undefined, 'a'],
      ['c', undefined, 'c'],
    ]);

    expect(Object.keys(generations).sort()).toEqual(['a', 'b', 'c']);
  });

  it('handles very deep family trees', () => {
    const depth = 20_000;
    const generations = generationsOfChain(depth);

    expect(generations).toBe(depth);
  });
});

function generationsOfChain(depth: number): number | undefined {
  const ids = Array.from({ length: depth }, (_, index) => `i${index}`);
  const families = ids.slice(1).map((childId, index) => ({
    familyId: `f${index}`,
    parentIds: [`i${index}`],
    childIds: [childId],
  }));
  return assignGenerations(ids, families)
    .flat()
    .find(({ memberIds }) => memberIds.includes('i0'))?.generation;
}
