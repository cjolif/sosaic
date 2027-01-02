import type { FamilyTree, FiliationStatus } from '@sosaic/gedcom';
import { filiationStatusIn, resolveFamilyLinks } from './family-links';

/** The status of the filiation that makes an ancestor doubtful. */
export type AncestorDoubt = Exclude<FiliationStatus, 'proven'>;

interface ParentLink {
  readonly parentId: string;
  readonly status: FiliationStatus | undefined;
}

/**
 * Finds the ancestors known only through a challenged or disproven filiation. The surest line to
 * the Sosa root decides for its ancestors: a doubt on one line says nothing about the others.
 */
export function findDoubtfulAncestors(
  familyTree: FamilyTree,
  sosaRootId: string | undefined,
): ReadonlyMap<string, AncestorDoubt> {
  const parentLinksOf = parentLinksByChild(familyTree);
  const links = [...parentLinksOf.values()].flat();
  const above = (status: AncestorDoubt) =>
    withAncestors(
      links.filter((link) => link.status === status).map(({ parentId }) => parentId),
      parentLinksOf,
    );
  const aboveChallenged = above('challenged');
  const aboveDisproven = above('disproven');
  const rootIds = sosaRootId === undefined ? [] : [sosaRootId];
  const notDisproven = withAncestors(
    rootIds,
    parentLinksOf,
    ({ status }) => status !== 'disproven',
  );
  const sure = withAncestors(
    rootIds,
    parentLinksOf,
    ({ status }) => status !== 'disproven' && status !== 'challenged',
  );

  const doubts = new Map<string, AncestorDoubt>();
  for (const id of [...aboveChallenged, ...aboveDisproven]) {
    if (!sure.has(id)) {
      doubts.set(id, aboveDisproven.has(id) && !notDisproven.has(id) ? 'disproven' : 'challenged');
    }
  }
  return doubts;
}

function parentLinksByChild(familyTree: FamilyTree): ReadonlyMap<string, readonly ParentLink[]> {
  const individualsById = new Map(
    familyTree.individuals.map((individual) => [individual.id, individual]),
  );
  const parentLinksOf = new Map<string, ParentLink[]>();
  for (const { familyId, parentIds, childIds } of resolveFamilyLinks(familyTree)) {
    for (const childId of childIds) {
      const status = filiationStatusIn(familyId, individualsById.get(childId));
      const links = parentIds.map((parentId) => ({ parentId, status }));
      parentLinksOf.set(childId, [...(parentLinksOf.get(childId) ?? []), ...links]);
    }
  }
  return parentLinksOf;
}

/** Returns individuals and their ancestors, through the links to follow. */
function withAncestors(
  individualIds: readonly string[],
  parentLinksOf: ReadonlyMap<string, readonly ParentLink[]>,
  follows: (link: ParentLink) => boolean = () => true,
): ReadonlySet<string> {
  const ids = new Set(individualIds);
  // The set grows while it is iterated.
  for (const id of ids) {
    for (const link of (parentLinksOf.get(id) ?? []).filter(follows)) {
      ids.add(link.parentId);
    }
  }
  return ids;
}
