import type { Individual } from '@sosaic/gedcom';
import { useMemo, useState } from 'react';
import styles from './IndividualList.module.css';
import { lifespan } from './lifespan';

interface IndividualListProps {
  readonly individuals: readonly Individual[];
  readonly selectedId: string | undefined;
  readonly onSelect: (id: string) => void;
}

const bySurnameThenGivenName = (a: Individual, b: Individual) =>
  (a.name.surname ?? '').localeCompare(b.name.surname ?? '') ||
  a.name.full.localeCompare(b.name.full);

export function IndividualList({ individuals, selectedId, onSelect }: IndividualListProps) {
  const [search, setSearch] = useState('');

  const visibleIndividuals = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return individuals
      .filter((individual) => individual.name.full.toLocaleLowerCase().includes(query))
      .sort(bySurnameThenGivenName);
  }, [individuals, search]);

  return (
    <section className={styles.panel} aria-labelledby="individuals-heading">
      <h2 id="individuals-heading">Individuals ({individuals.length})</h2>
      <input
        type="search"
        placeholder="Search by name"
        aria-label="Search by name"
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
      />
      <ul className={styles.list}>
        {visibleIndividuals.map((individual) => (
          <li key={individual.id}>
            <button
              type="button"
              className={styles.item}
              aria-pressed={individual.id === selectedId}
              onClick={() => {
                onSelect(individual.id);
              }}
            >
              <span>{individual.name.full}</span>
              <span className={styles.lifespan}>{lifespan(individual)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
