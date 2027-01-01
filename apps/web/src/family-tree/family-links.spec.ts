import { describe, expect, it } from 'vitest';
import { resolveFamilyLinks } from './family-links';
import { familyTreeOf } from './family-tree-fixtures';

describe('resolveFamilyLinks', () => {
  it('ignores dangling references', () => {
    const familyTree = familyTreeOf([['father', 'mother', 'child']]);

    expect(
      resolveFamilyLinks({
        ...familyTree,
        individuals: familyTree.individuals.filter(({ id }) => id === 'father' || id === 'child'),
      }),
    ).toEqual([{ familyId: 'F1', parentIds: ['father'], childIds: ['child'] }]);
  });

  it('leaves out the link closing an ancestry loop and keeps siblings', () => {
    const links = resolveFamilyLinks(
      familyTreeOf([
        ['a', undefined, 'b', 'sibling'],
        ['b', undefined, 'a'],
      ]),
    );

    expect(links.flatMap(({ childIds }) => childIds)).toHaveLength(2);
    expect(links[0]?.childIds).toContain('sibling');
  });
});
