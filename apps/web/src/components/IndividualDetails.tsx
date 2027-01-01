import type { Individual, LifeEvent } from '@sosaic/gedcom';
import type { Relatives } from '../family-tree/family-tree-index';
import styles from './IndividualDetails.module.css';

interface IndividualDetailsProps {
  readonly individual: Individual;
  readonly relatives: Relatives;
  readonly onSelect: (id: string) => void;
}

const SEX_LABELS: Record<Individual['sex'], string> = {
  M: 'Male',
  F: 'Female',
  X: 'Other',
  U: 'Unknown',
};

function formatEvent(event: LifeEvent | undefined): string | undefined {
  const parts = [event?.date?.text, event?.place].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : undefined;
}

function RelativeList({
  title,
  individuals,
  onSelect,
}: {
  readonly title: string;
  readonly individuals: readonly Individual[];
  readonly onSelect: (id: string) => void;
}) {
  if (individuals.length === 0) {
    return null;
  }
  return (
    <div>
      <h3>{title}</h3>
      <ul className={styles.relatives}>
        {individuals.map((relative) => (
          <li key={relative.id}>
            <button
              type="button"
              className={styles.link}
              onClick={() => {
                onSelect(relative.id);
              }}
            >
              {relative.name.full}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function IndividualDetails({ individual, relatives, onSelect }: IndividualDetailsProps) {
  const facts: [string, string | undefined][] = [
    ['Sex', SEX_LABELS[individual.sex]],
    ['Birth', formatEvent(individual.birth)],
    ['Death', formatEvent(individual.death)],
  ];

  return (
    <article className={styles.details} aria-labelledby="individual-heading">
      <h2 id="individual-heading">{individual.name.full}</h2>
      <dl className={styles.facts}>
        {facts.map(([label, value]) =>
          value === undefined ? null : (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ),
        )}
      </dl>
      <RelativeList title="Parents" individuals={relatives.parents} onSelect={onSelect} />
      <RelativeList title="Spouses" individuals={relatives.spouses} onSelect={onSelect} />
      <RelativeList title="Children" individuals={relatives.children} onSelect={onSelect} />
      {individual.notes.length > 0 && (
        <div>
          <h3>Notes</h3>
          {individual.notes.map((note, index) => (
            <p key={index} className={styles.note}>
              {note}
            </p>
          ))}
        </div>
      )}
    </article>
  );
}
