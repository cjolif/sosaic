import type { Individual, SosaNumbers } from '@sosaic/gedcom';
import { useMemo, useState } from 'react';
import styles from './IndividualList.module.css';
import { lifespan } from './lifespan';
import { ShownCount } from './ShownCount';

interface IndividualListProps {
  readonly individuals: readonly Individual[];
  readonly sosaNumbers: SosaNumbers;
  readonly selectedId: string | undefined;
  readonly onSelect: (id: string) => void;
}

const bySurnameThenGivenName = (a: Individual, b: Individual) =>
  (a.name.surname ?? '').localeCompare(b.name.surname ?? '') ||
  a.name.full.localeCompare(b.name.full);

const smallestSosa = (numbers: SosaNumbers, id: string) => numbers.get(id)?.[0];

export function IndividualList({
  individuals,
  sosaNumbers,
  selectedId,
  onSelect,
}: IndividualListProps) {
  const [search, setSearch] = useState('');
  const [ancestorsOnly, setAncestorsOnly] = useState(false);

  const visibleIndividuals = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const matching = individuals.filter((individual) =>
      individual.name.full.toLocaleLowerCase().includes(query),
    );
    if (!ancestorsOnly) {
      return matching.sort(bySurnameThenGivenName);
    }
    return matching
      .flatMap((individual) => {
        const sosa = smallestSosa(sosaNumbers, individual.id);
        return sosa === undefined ? [] : [{ individual, sosa }];
      })
      .sort((a, b) => (a.sosa < b.sosa ? -1 : 1))
      .map(({ individual }) => individual);
  }, [individuals, sosaNumbers, search, ancestorsOnly]);

  return (
    <section className={styles.panel} aria-labelledby="individuals-heading">
      <div className={styles.heading}>
        <h2 id="individuals-heading">Individuals</h2>
        <ShownCount shown={visibleIndividuals.length} total={individuals.length} />
      </div>
      <input
        type="search"
        placeholder="Search by name"
        aria-label="Search by name"
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
      />
      <label className={styles.filter}>
        <input
          type="checkbox"
          checked={ancestorsOnly}
          disabled={sosaNumbers.size === 0}
          onChange={(event) => {
            setAncestorsOnly(event.target.checked);
          }}
        />
        Ancestors only, by Sosa number
      </label>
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
              <span>
                {individual.name.full}
                {sosaNumbers.has(individual.id) && (
                  <span className={styles.sosa}>
                    {' '}
                    Sosa {String(smallestSosa(sosaNumbers, individual.id))}
                  </span>
                )}
              </span>
              <span className={styles.lifespan}>{lifespan(individual)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
