import type {
  Family,
  FamilyTree,
  Filiation,
  FiliationStatus,
  Individual,
  LifeEvent,
  LifeEventType,
  Repository,
  Source,
  SourceCitation,
} from '@sosaic/gedcom';
import { filiationStatusIn } from './family-links';

export interface Parent {
  readonly individual: Individual;
  readonly filiation: Filiation;
  readonly status?: FiliationStatus;
}

export interface Child {
  readonly individual: Individual;
  readonly status?: FiliationStatus;
}

export interface Relatives {
  readonly parents: readonly Parent[];
  readonly spouses: readonly Individual[];
  readonly children: readonly Child[];
}

/** What a source is cited for: an individual or one of their families, or a life event of these. */
export type CitationSubject =
  | { readonly of: 'individual'; readonly event?: LifeEventType }
  | { readonly of: 'family'; readonly event?: LifeEventType; readonly spouse?: Individual };

export interface CitedSource {
  readonly citation: SourceCitation;
  /** Left out when the citation describes the source in place. */
  readonly source?: Source;
  readonly locations: readonly { readonly repository: Repository; readonly callNumber?: string }[];
  readonly subjects: readonly CitationSubject[];
}

/** Resolves the cross-references of a family tree for navigation. */
export class FamilyTreeIndex {
  private readonly individualsById: ReadonlyMap<string, Individual>;
  private readonly familiesById: ReadonlyMap<string, Family>;
  private readonly sourcesById: ReadonlyMap<string, Source>;
  private readonly repositoriesById: ReadonlyMap<string, Repository>;

  constructor(readonly familyTree: FamilyTree) {
    this.individualsById = new Map(
      familyTree.individuals.map((individual) => [individual.id, individual]),
    );
    this.familiesById = new Map(familyTree.families.map((family) => [family.id, family]));
    this.sourcesById = new Map(familyTree.sources.map((source) => [source.id, source]));
    this.repositoriesById = new Map(
      familyTree.repositories.map((repository) => [repository.id, repository]),
    );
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
      parents: individual.childInFamilies.flatMap(({ familyId, ...relation }) => {
        const family = this.familiesById.get(familyId);
        return family
          ? individuals([family.husbandId, family.wifeId]).map((parent) => ({
              individual: parent,
              ...relation,
            }))
          : [];
      }),
      spouses: individuals(
        spouseFamilies
          .flatMap((family) => [family.husbandId, family.wifeId])
          .filter((id) => id !== individual.id),
      ),
      children: spouseFamilies.flatMap((family) =>
        individuals(family.childIds).map((child) => {
          const status = filiationStatusIn(family.id, child);
          return { individual: child, ...(status && { status }) };
        }),
      ),
    };
  }

  /** The sources cited for an individual and the families in which they are a spouse. */
  citedSourcesOf(individual: Individual): readonly CitedSource[] {
    const families = individual.spouseInFamilyIds.flatMap((id) => this.familiesById.get(id) ?? []);
    const citations = [
      ...citationsOf(individual, { of: 'individual' }),
      ...families.flatMap((family) => {
        const spouse = [family.husbandId, family.wifeId]
          .filter((id) => id !== undefined && id !== individual.id)
          .map((id) => this.individualsById.get(id ?? ''))
          .find((candidate) => candidate !== undefined);
        return citationsOf(family, { of: 'family', ...(spouse && { spouse }) });
      }),
    ];

    // The same page is often cited for several life events, e.g. a birth and a baptism.
    const byReference = Map.groupBy(citations, ({ citation }) =>
      JSON.stringify([
        'sourceId' in citation ? citation.sourceId : null,
        'description' in citation ? citation.description : null,
        citation.page,
        citation.quality,
      ]),
    );
    return [...byReference.values()].flatMap((group) => {
      const [first] = group;
      const resolved = first && this.resolveCitation(first.citation);
      return resolved ? [{ ...resolved, subjects: group.map(({ subject }) => subject) }] : [];
    });
  }

  private resolveCitation(citation: SourceCitation): Omit<CitedSource, 'subjects'> | undefined {
    if ('description' in citation) {
      return { citation, locations: [] };
    }
    const source = this.sourcesById.get(citation.sourceId);
    return (
      source && {
        citation,
        source,
        locations: source.locations.flatMap(({ repositoryId, ...location }) => {
          const repository = this.repositoriesById.get(repositoryId);
          return repository ? [{ repository, ...location }] : [];
        }),
      }
    );
  }
}

function citationsOf(
  cited: {
    readonly sourceCitations: readonly SourceCitation[];
    readonly events: readonly LifeEvent[];
  },
  subject: CitationSubject,
): readonly { readonly citation: SourceCitation; readonly subject: CitationSubject }[] {
  return [
    ...cited.sourceCitations.map((citation) => ({ citation, subject })),
    ...cited.events.flatMap(({ type, sourceCitations = [] }) =>
      sourceCitations.map((citation) => ({ citation, subject: { ...subject, event: type } })),
    ),
  ];
}
