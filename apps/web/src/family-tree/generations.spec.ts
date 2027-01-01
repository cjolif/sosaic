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
  it('numbers generations from the oldest one', () => {
    expect(
      generationsOf([
        ['grandfather', 'grandmother', 'father', 'aunt'],
        ['father', 'mother', 'child'],
      ]),
    ).toEqual({ grandfather: 1, grandmother: 1, father: 2, mother: 2, aunt: 2, child: 3 });
  });

  it('puts the parents of a spouse right before them, however deep the other lineage is', () => {
    expect(
      generationsOf([
        ['a1', undefined, 'a2'],
        ['a2', undefined, 'a3'],
        ['a3', 'wife', 'child'],
        ['father-in-law', undefined, 'wife', 'sister-in-law'],
      ]),
    ).toMatchObject({ a1: 1, a3: 3, wife: 3, 'father-in-law': 2, 'sister-in-law': 3 });
  });

  it('puts an individual married twice between their spouses', () => {
    const [groups] = assign([
      ['husband', 'first wife', 'elder'],
      ['husband', 'second wife', 'younger'],
    ]);

    expect(groups?.find(({ generation }) => generation === 1)?.memberIds).toEqual([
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
      ancestor: 1,
      childless: 2,
      w1: 2,
      w2: 3,
      w3: 4,
      w4: 5,
      wife: 6,
      h1: 4,
      h2: 5,
      husband: 6,
      child: 7,
    });
  });

  it('keeps an uncle and niece who married together', () => {
    expect(
      generationsOf([
        ['grandfather', undefined, 'father', 'uncle'],
        ['father', undefined, 'niece'],
        ['uncle', 'niece', 'child'],
      ]),
    ).toEqual({ grandfather: 1, father: 2, uncle: 3, niece: 3, child: 4 });
  });

  it('separates spouses when one descends from the other', () => {
    expect(
      generationsOf([
        ['father', 'mother', 'daughter'],
        ['father', 'daughter', 'child'],
      ]),
    ).toEqual({ father: 1, mother: 1, daughter: 2, child: 3 });
  });

  it('separates spouses when marriages between two families contradict each other', () => {
    const generations = generationsOf([
      ['father', undefined, 'son'],
      [undefined, 'widow', 'daughter'],
      ['son', 'widow'],
      ['father', 'daughter'],
    ]);

    expect(generations).toEqual({ father: 1, son: 2, widow: 2, daughter: 3 });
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
    expect(generationsOf([['a', undefined, 'b']], ['alone'])).toEqual({ a: 1, b: 2, alone: 1 });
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
    .find(({ memberIds }) => memberIds.includes(`i${depth - 1}`))?.generation;
}
