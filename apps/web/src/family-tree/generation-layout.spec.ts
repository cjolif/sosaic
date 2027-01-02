import { describe, expect, it } from 'vitest';
import { type FamilyFixture, familyTreeOf } from './family-tree-fixtures';
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  type GenerationLayout,
  columnX,
  layOutGenerations,
} from './generation-layout';

const cardOf = (layout: GenerationLayout, id: string) => {
  const card = layout.cards.find(({ individual }) => individual.id === id);
  if (!card) throw new Error(`No card for ${id}`);
  return card;
};

function expectNoOverlap({ cards }: GenerationLayout) {
  for (const column of Map.groupBy(cards, ({ generation }) => generation).values()) {
    const tops = column.map(({ y }) => y).sort((a, b) => a - b);
    for (const [index, top] of tops.slice(1).entries()) {
      expect(top - (tops[index] ?? 0)).toBeGreaterThanOrEqual(CARD_HEIGHT);
    }
  }
}

describe('layOutGenerations', () => {
  it('returns an empty layout for an empty family tree', () => {
    expect(layOutGenerations(familyTreeOf([]))).toEqual({
      firstGeneration: 1,
      generationCount: 0,
      width: 0,
      height: 0,
      cards: [],
      links: [],
    });
  });

  it('places the youngest generation on the left and children around the middle of their parents', () => {
    const layout = layOutGenerations(familyTreeOf([['father', 'mother', 'son', 'daughter']]));
    const centerOf = (...ids: string[]) =>
      ids.reduce((sum, id) => sum + cardOf(layout, id).y, 0) / ids.length;

    expect(layout.generationCount).toBe(2);
    expect(cardOf(layout, 'father').x).toBe(columnX(1));
    expect(cardOf(layout, 'son').x).toBe(columnX(0));
    expect(centerOf('father', 'mother')).toBeCloseTo(centerOf('son', 'daughter'));
    expectNoOverlap(layout);
  });

  it('links children to the middle of their parents', () => {
    const layout = layOutGenerations(familyTreeOf([['father', 'mother', 'child']]));
    const [link] = layout.links;

    expect(layout.links).toHaveLength(1);
    expect(link).toMatchObject({
      familyId: 'F1',
      parentIds: ['father', 'mother'],
      childId: 'child',
      skipsGenerations: false,
    });
    expect(link?.points).toEqual([
      {
        x: columnX(1),
        y: (cardOf(layout, 'father').y + cardOf(layout, 'mother').y + CARD_HEIGHT) / 2,
      },
      { x: columnX(0) + CARD_WIDTH, y: cardOf(layout, 'child').y + CARD_HEIGHT / 2 },
    ]);
  });

  it('routes links that skip a generation between its cards', () => {
    const layout = layOutGenerations(
      familyTreeOf([
        ['grandfather', undefined, 'father', 'uncle'],
        ['father', undefined, 'niece'],
        ['uncle', 'niece', 'child'],
      ]),
    );
    const link = layout.links.find(({ childId }) => childId === 'uncle');
    const father = cardOf(layout, 'father');
    const crossing = link?.points.filter(({ x }) => x === columnX(2));

    expect(link?.skipsGenerations).toBe(true);
    expect(crossing).toHaveLength(1);
    for (const { y } of crossing ?? []) {
      expect(y < father.y || y > father.y + CARD_HEIGHT).toBe(true);
    }
  });

  it('links a child to each parent when they belong to different generations', () => {
    const layout = layOutGenerations(
      familyTreeOf([
        ['father', 'mother', 'daughter'],
        ['father', 'daughter', 'child'],
      ]),
    );

    expect(
      layout.links.filter(({ childId }) => childId === 'child').map(({ parentIds }) => parentIds),
    ).toEqual([['father'], ['daughter']]);
  });

  it('links children to the outermost parent when other spouses stand in between', () => {
    const layout = layOutGenerations(
      familyTreeOf([
        ['husband', 'wife 1', 'child 1'],
        ['husband', 'wife 2', 'child 2'],
        ['husband', 'wife 3', 'child 3'],
      ]),
    );
    const startYs = layout.links.map(({ points }) => points[0]?.y);

    expect(new Set(startYs).size).toBe(3);
  });

  it('stacks unrelated families without overlap', () => {
    const families: FamilyFixture[] = [
      ['a', 'b', 'c', 'd', 'e'],
      ['f', 'g', 'h'],
    ];
    const layout = layOutGenerations(familyTreeOf(families, ['alone']));
    const bottom = Math.max(...layout.cards.map(({ y }) => y + CARD_HEIGHT));

    expect(layout.cards).toHaveLength(9);
    expect(Math.min(...layout.cards.map(({ y }) => y))).toBe(0);
    expect(layout.height).toBe(bottom);
    expectNoOverlap(layout);
  });

  it('restricts the layout to an individual and their descendants', () => {
    const familyTree = familyTreeOf([
      ['grandfather', 'grandmother', 'father', 'uncle'],
      ['father', 'mother', 'child'],
      ['uncle', 'aunt', 'cousin'],
      ['child', 'spouse', 'grandchild'],
    ]);
    const layout = layOutGenerations(familyTree, { descendantsOf: 'uncle' });
    const whole = layOutGenerations(familyTree);

    expect(layout.cards.map(({ individual }) => individual.id)).toEqual(['uncle', 'cousin']);
    expect(layout.links.map(({ childId }) => childId)).toEqual(['cousin']);
    expect(cardOf(layout, 'cousin').generation).toBe(cardOf(whole, 'cousin').generation);
    expect(layout).toMatchObject({ firstGeneration: 2, generationCount: 2 });
    expect(cardOf(layout, 'cousin').x).toBe(columnX(0));
  });

  it('restricts the layout to some individuals', () => {
    const familyTree = familyTreeOf([
      ['grandfather', 'grandmother', 'father', 'uncle'],
      ['father', 'mother', 'child'],
    ]);
    const layout = layOutGenerations(familyTree, {
      individualIds: new Set(['grandfather', 'father', 'child']),
    });
    const whole = layOutGenerations(familyTree);

    expect(layout.cards.map(({ individual }) => individual.id).sort()).toEqual([
      'child',
      'father',
      'grandfather',
    ]);
    expect(layout.links.map(({ childId }) => childId).sort()).toEqual(['child', 'father']);
    expect(cardOf(layout, 'grandfather').generation).toBe(cardOf(whole, 'grandfather').generation);
  });

  it('gives links the status of their filiation, and leaves disproven children out of descendants', () => {
    const familyTree = familyTreeOf([['father', undefined, 'proven child', 'disproven child']]);
    const withStatus = {
      ...familyTree,
      individuals: familyTree.individuals.map((individual) =>
        individual.id === 'disproven child'
          ? {
              ...individual,
              childInFamilies: [
                { familyId: 'F1', filiation: 'unknown', status: 'disproven' } as const,
              ],
            }
          : individual,
      ),
    };

    expect(
      layOutGenerations(withStatus).links.map(({ childId, status }) => [childId, status]),
    ).toEqual([
      ['proven child', undefined],
      ['disproven child', 'disproven'],
    ]);
    expect(
      layOutGenerations(withStatus, { descendantsOf: 'father' }).cards.map(
        ({ individual }) => individual.id,
      ),
    ).toEqual(['father', 'proven child']);
  });
});
