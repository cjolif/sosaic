import type { FamilyTree, FiliationStatus, Individual } from '@sosaic/gedcom';
import {
  type FamilyLinks,
  filiationStatusIn,
  resolveFamilyLinks,
  withDescendants,
} from './family-links';
import { assignGenerations, type SpouseGroup } from './generations';

export const CARD_WIDTH = 200;
export const CARD_HEIGHT = 48;
/** Width of a generation's column, cards being centered in it. */
export const GENERATION_WIDTH = 280;

const SPOUSE_GAP = 4;
const GROUP_GAP = 20;
const UNRELATED_GAP = 48;
const SWEEPS = 24;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface IndividualCard extends Point {
  readonly individual: Individual;
  readonly generation: number;
}

/** Links the parents of a family to one of their children. */
export interface ChildLink {
  readonly familyId: string;
  /** The parents the link starts from: both, unless they are apart. */
  readonly parentIds: readonly string[];
  readonly childId: string;
  readonly status?: FiliationStatus;
  /** From the parents to the child, with one point per skipped generation in between. */
  readonly points: readonly Point[];
  readonly skipsGenerations: boolean;
}

export interface GenerationLayout {
  /** Youngest generation shown, in the first column. */
  readonly firstGeneration: number;
  readonly generationCount: number;
  readonly width: number;
  readonly height: number;
  readonly cards: readonly IndividualCard[];
  readonly links: readonly ChildLink[];
}

/** Something that takes vertical room in a generation: a spouse group, or a link crossing it. */
interface Block {
  readonly generation: number;
  readonly height: number;
  y: number;
  readonly older: Connection[];
  readonly younger: Connection[];
}

interface Anchor {
  readonly block: Block;
  readonly offset: number;
}

interface Connection {
  /** Height at which the link touches the block itself. */
  readonly offset: number;
  readonly other: Anchor;
}

interface PlacedMember extends Anchor {
  readonly id: string;
  readonly position: number;
}

interface LinkStart {
  readonly parentIds: readonly string[];
  readonly anchor: Anchor;
}

interface LinkRoute {
  readonly familyId: string;
  readonly parentIds: readonly string[];
  readonly childId: string;
  readonly anchors: readonly Anchor[];
}

/** Individuals to show: an individual and their descendants, or any set of individuals. */
export type LayoutRestriction =
  { readonly descendantsOf: string } | { readonly individualIds: ReadonlySet<string> };

/**
 * Places every individual in the column of their generation, youngest generation first.
 *
 * @param restriction restricts the layout to some individuals, who keep the generation they have
 * in the whole family tree
 */
export function layOutGenerations(
  familyTree: FamilyTree,
  restriction?: LayoutRestriction,
): GenerationLayout {
  const families = resolveFamilyLinks(familyTree);
  const individualsById = new Map(
    familyTree.individuals.map((individual) => [individual.id, individual]),
  );
  const statusOf = (familyId: string, childId: string) =>
    filiationStatusIn(familyId, individualsById.get(childId));
  const members = new Map<string, PlacedMember>();
  const shownIds =
    restriction === undefined
      ? undefined
      : 'descendantsOf' in restriction
        ? withDescendants(
            restriction.descendantsOf,
            families.map((family) => ({
              ...family,
              childIds: family.childIds.filter(
                (id) => statusOf(family.familyId, id) !== 'disproven',
              ),
            })),
          )
        : restriction.individualIds;
  const relatedBlocks = assignGenerations(
    familyTree.individuals.map(({ id }) => id),
    families,
  )
    .map((groups) => (shownIds ? keepMembers(groups, shownIds) : groups))
    .filter((groups) => groups.length > 0)
    .map((groups) => groups.map((group) => toBlock(group, members)));

  const routes = families.flatMap((family) => routeLinks(family, members));
  for (const { anchors } of routes) {
    connect(anchors);
  }

  let height = 0;
  for (const blocks of relatedBlocks) {
    height = arrange(blocks, height === 0 ? 0 : height + UNRELATED_GAP);
  }

  const shownGenerations = relatedBlocks.flat().map(({ generation }) => generation);
  const firstGeneration = shownGenerations.reduce((a, b) => Math.min(a, b), Infinity);
  const lastGeneration = shownGenerations.reduce((a, b) => Math.max(a, b), 0);
  const generationCount = lastGeneration === 0 ? 0 : lastGeneration - firstGeneration + 1;
  const xOf = (generation: number) => columnX(generation - firstGeneration);

  return {
    firstGeneration: lastGeneration === 0 ? 1 : firstGeneration,
    generationCount,
    width: generationCount * GENERATION_WIDTH,
    height,
    cards: familyTree.individuals.flatMap((individual) => {
      const member = members.get(individual.id);
      if (!member) {
        return [];
      }
      const { generation, y } = member.block;
      return [
        {
          individual,
          generation,
          x: xOf(generation),
          y: y + member.offset - CARD_HEIGHT / 2,
        },
      ];
    }),
    links: routes.map((route) => {
      const status = statusOf(route.familyId, route.childId);
      return { ...toChildLink(route, xOf), ...(status && { status }) };
    }),
  };
}

/** Horizontal position of the cards of a column, 0 being the first one. */
export function columnX(column: number): number {
  return column * GENERATION_WIDTH + (GENERATION_WIDTH - CARD_WIDTH) / 2;
}

function keepMembers(
  groups: readonly SpouseGroup[],
  ids: ReadonlySet<string>,
): readonly SpouseGroup[] {
  return groups
    .map((group) => ({ ...group, memberIds: group.memberIds.filter((id) => ids.has(id)) }))
    .filter(({ memberIds }) => memberIds.length > 0);
}

function toBlock(
  { memberIds, generation }: SpouseGroup,
  members: Map<string, PlacedMember>,
): Block {
  const block: Block = {
    generation,
    height: memberIds.length * (CARD_HEIGHT + SPOUSE_GAP) - SPOUSE_GAP,
    y: 0,
    older: [],
    younger: [],
  };
  for (const [position, id] of memberIds.entries()) {
    const offset = position * (CARD_HEIGHT + SPOUSE_GAP) + CARD_HEIGHT / 2;
    members.set(id, { id, block, offset, position });
  }
  return block;
}

function routeLinks(
  { familyId, parentIds, childIds }: FamilyLinks,
  members: ReadonlyMap<string, PlacedMember>,
): readonly LinkRoute[] {
  const starts = linkStarts(parentIds.flatMap((id) => members.get(id) ?? []));
  return childIds.flatMap((childId) => {
    const child = members.get(childId);
    return child
      ? starts.map(({ parentIds: startIds, anchor }) => ({
          familyId,
          parentIds: startIds,
          childId,
          anchors: [anchor, ...crossedGenerations(anchor.block, child.block), child],
        }))
      : [];
  });
}

/** Children hang from between their parents, or from each parent when they are apart. */
function linkStarts(parents: readonly PlacedMember[]): readonly LinkStart[] {
  const [first, second] = parents;
  if (!first || first.block !== second?.block) {
    return parents.map((parent) => ({ parentIds: [parent.id], anchor: parent }));
  }
  const parentIds = [first.id, second.id];
  if (Math.abs(first.position - second.position) === 1) {
    const offset = (first.offset + second.offset) / 2;
    return [{ parentIds, anchor: { block: first.block, offset } }];
  }
  // Other spouses stand in between: the parent at the edge of the group is the least ambiguous.
  return [{ parentIds, anchor: first.position > second.position ? first : second }];
}

function crossedGenerations(parent: Block, child: Block): readonly Anchor[] {
  const count = parent.generation - child.generation - 1;
  return Array.from({ length: count }, (_, index) => ({
    block: {
      generation: parent.generation - index - 1,
      height: 0,
      y: 0,
      older: [],
      younger: [],
    },
    offset: 0,
  }));
}

function connect(anchors: readonly Anchor[]): void {
  for (const [index, younger] of anchors.slice(1).entries()) {
    const older = anchors[index];
    if (older) {
      older.block.younger.push({ offset: older.offset, other: younger });
      younger.block.older.push({ offset: younger.offset, other: older });
    }
  }
}

/** Places related blocks below `top` and returns the bottom of the lowest one. */
function arrange(blocks: readonly Block[], top: number): number {
  const generations = Map.groupBy(connectedBlocks(blocks), ({ generation }) => generation);
  // Oldest generation first.
  const columns = [...generations.entries()].sort(([a], [b]) => b - a).map(([, column]) => column);
  for (const column of columns) {
    stack(column, () => 0);
  }

  // Alternately pulls each generation towards the previous one and towards the next one.
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    const towardsOlder = sweep % 2 === 0;
    for (const column of towardsOlder ? columns : columns.toReversed()) {
      pull(column, ({ older, younger }) => (towardsOlder ? older : younger));
    }
  }
  for (const column of columns) {
    pull(column, ({ older, younger }) => [...older, ...younger]);
  }

  const placed = columns.flat();
  const highest = placed.reduce((minimum, { y }) => Math.min(minimum, y), Infinity);
  for (const block of placed) {
    block.y += top - highest;
  }
  return placed.reduce((maximum, { y, height }) => Math.max(maximum, y + height), top);
}

/** Lists blocks depth first, so that close relatives start close to each other. */
function connectedBlocks(blocks: readonly Block[]): readonly Block[] {
  const visited = new Set<Block>();
  const pending = blocks.slice(0, 1);
  for (let block = pending.pop(); block; block = pending.pop()) {
    if (!visited.has(block)) {
      visited.add(block);
      pending.push(...[...block.older, ...block.younger].map(({ other }) => other.block));
    }
  }
  return [...visited];
}

function pull(column: Block[], connectionsOf: (block: Block) => readonly Connection[]): void {
  const targets = new Map(
    column.map((block) => {
      const connections = connectionsOf(block);
      const total = connections.reduce(
        (sum, { offset, other }) => sum + other.block.y + other.offset - offset,
        0,
      );
      return [block, connections.length === 0 ? block.y : total / connections.length];
    }),
  );
  const targetOf = (block: Block) => targets.get(block) ?? block.y;
  const centerOf = (block: Block) => targetOf(block) + block.height / 2;
  column.sort((a, b) => centerOf(a) - centerOf(b));
  stack(column, targetOf);
}

/** Moves the blocks of a generation as close as possible to their targets without overlap. */
function stack(column: readonly Block[], targetOf: (block: Block) => number): void {
  const piles: { blocks: Block[]; y: number; height: number }[] = [];
  for (const block of column) {
    let pile = { blocks: [block], y: targetOf(block), height: block.height + GROUP_GAP };
    for (let above = piles.at(-1); above && above.y + above.height > pile.y; above = piles.at(-1)) {
      piles.pop();
      const count = above.blocks.length + pile.blocks.length;
      const y =
        (above.y * above.blocks.length + (pile.y - above.height) * pile.blocks.length) / count;
      // Extends the larger list in place: copying it each time would be quadratic.
      above.blocks.push(...pile.blocks);
      pile = { blocks: above.blocks, y, height: above.height + pile.height };
    }
    piles.push(pile);
  }

  for (const pile of piles) {
    let y = pile.y;
    for (const block of pile.blocks) {
      block.y = y;
      y += block.height + GROUP_GAP;
    }
  }
}

function toChildLink(
  { familyId, parentIds, childId, anchors }: LinkRoute,
  xOf: (generation: number) => number,
): ChildLink {
  const last = anchors.length - 1;
  return {
    familyId,
    parentIds,
    childId,
    points: anchors.flatMap(({ block, offset }, index) => {
      const x = xOf(block.generation);
      const y = block.y + offset;
      const left = { x, y };
      const right = { x: x + CARD_WIDTH, y };
      if (index === 0) {
        return [left];
      }
      return index === last ? [right] : [right, left];
    }),
    skipsGenerations: anchors.length > 2,
  };
}
