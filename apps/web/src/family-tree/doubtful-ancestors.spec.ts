import type { FamilyTree, FiliationStatus } from '@sosaic/gedcom';
import { describe, expect, it } from 'vitest';
import { findDoubtfulAncestors } from './doubtful-ancestors';
import { familyTreeOf } from './family-tree-fixtures';

/** Sets the status of the filiations of some children. */
function withStatuses(
  familyTree: FamilyTree,
  statuses: Readonly<Record<string, FiliationStatus>>,
): FamilyTree {
  return {
    ...familyTree,
    individuals: familyTree.individuals.map((individual) => {
      const status = statuses[individual.id];
      return status
        ? {
            ...individual,
            childInFamilies: individual.childInFamilies.map((family) => ({ ...family, status })),
          }
        : individual;
    }),
  };
}

const doubtsOf = (
  familyTree: FamilyTree,
  statuses: Readonly<Record<string, FiliationStatus>>,
  sosaRootId?: string,
) => Object.fromEntries(findDoubtfulAncestors(withStatuses(familyTree, statuses), sosaRootId));

const line = familyTreeOf([
  ['great-grandfather', 'great-grandmother', 'grandfather'],
  ['grandfather', 'grandmother', 'father'],
  ['father', 'mother', 'child'],
]);

describe('findDoubtfulAncestors', () => {
  it('finds all the ancestors above a challenged filiation', () => {
    expect(doubtsOf(line, { father: 'challenged' }, 'child')).toEqual({
      grandfather: 'challenged',
      grandmother: 'challenged',
      'great-grandfather': 'challenged',
      'great-grandmother': 'challenged',
    });
  });

  it('keeps the strongest doubt of a line', () => {
    const disproven = { 'great-grandfather': 'disproven', 'great-grandmother': 'disproven' };

    expect(doubtsOf(line, { father: 'challenged', grandfather: 'disproven' }, 'child')).toEqual({
      grandfather: 'challenged',
      grandmother: 'challenged',
      ...disproven,
    });
    expect(doubtsOf(line, { father: 'disproven', grandfather: 'challenged' }, 'child')).toEqual({
      grandfather: 'disproven',
      grandmother: 'disproven',
      ...disproven,
    });
  });

  it('has no doubt without status, or with proven filiations', () => {
    expect(doubtsOf(line, {}, 'child')).toEqual({});
    expect(doubtsOf(line, { father: 'proven' }, 'child')).toEqual({});
  });

  it('lets the surest line to the Sosa root decide', () => {
    const cousins = familyTreeOf([
      ['ancestor', 'ancestress', 'uncle', 'aunt'],
      ['uncle', undefined, 'father'],
      [undefined, 'aunt', 'mother'],
      ['father', 'mother', 'child'],
    ]);

    expect(doubtsOf(cousins, { father: 'disproven' }, 'child')).toEqual({ uncle: 'disproven' });
    expect(doubtsOf(cousins, { father: 'disproven', mother: 'challenged' }, 'child')).toEqual({
      uncle: 'disproven',
      aunt: 'challenged',
      ancestor: 'challenged',
      ancestress: 'challenged',
    });
  });

  it('ignores the sure line of a sibling who is not an ancestor of the Sosa root', () => {
    const siblings = familyTreeOf([
      ['grandfather', 'grandmother', 'father', 'uncle'],
      ['father', 'mother', 'child'],
    ]);

    expect(doubtsOf(siblings, { father: 'challenged' }, 'child')).toEqual({
      grandfather: 'challenged',
      grandmother: 'challenged',
    });
  });

  it('finds doubtful ancestors who are not those of the Sosa root, or without root', () => {
    const expected = { 'great-grandfather': 'disproven', 'great-grandmother': 'disproven' };

    expect(doubtsOf(line, { grandfather: 'disproven' }, 'mother')).toEqual(expected);
    expect(doubtsOf(line, { grandfather: 'disproven' })).toEqual(expected);
  });
});
