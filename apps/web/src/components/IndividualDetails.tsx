import type { Filiation, FiliationStatus, Individual, LifeEvent } from '@sosaic/gedcom';
import type { CitedSource, Relatives } from '../family-tree/family-tree-index';
import { CitedSourceList } from './CitedSourceList';
import { eventDateLabel } from './event-date-label';
import { EVENT_LABELS } from './event-labels';
import styles from './IndividualDetails.module.css';
import { sosaLabel } from './sosa-label';

interface IndividualDetailsProps {
  readonly individual: Individual;
  /** Sosa numbers of the individual, undefined when not an ancestor of the Sosa root. */
  readonly sosaNumbers: readonly bigint[] | undefined;
  readonly isSosaRoot: boolean;
  readonly onSetSosaRoot: (id: string) => void;
  readonly relatives: Relatives;
  readonly citedSources: readonly CitedSource[];
  readonly onSelect: (id: string) => void;
}

const SEX_LABELS: Record<Individual['sex'], string> = {
  M: 'Male',
  F: 'Female',
  X: 'Other',
  U: 'Unknown',
};

/** Qualifier shown after a parent's name; birth parents need none. */
const FILIATION_LABELS: Record<Filiation, string | undefined> = {
  birth: undefined,
  unknown: undefined,
  adopted: 'adoptive',
  foster: 'foster',
  sealing: 'sealing',
  other: 'other filiation',
};

const STATUS_LABELS: Record<FiliationStatus, string | undefined> = {
  challenged: 'challenged',
  disproven: 'disproven',
  proven: undefined,
};

interface Relative {
  readonly individual: Individual;
  readonly qualifier?: string | undefined;
}

function formatEvent(event: LifeEvent): string {
  const parts = [event.description, event.date && eventDateLabel(event.date), event.place].filter(
    Boolean,
  );
  // GEDCOM can record that an event happened without any detail ("1 DEAT Y").
  return parts.length > 0 ? parts.join(', ') : 'Yes';
}

function RelativeList({
  title,
  relatives,
  onSelect,
}: {
  readonly title: string;
  readonly relatives: readonly Relative[];
  readonly onSelect: (id: string) => void;
}) {
  if (relatives.length === 0) {
    return null;
  }
  return (
    <div>
      <h3>{title}</h3>
      <ul className={styles.relatives}>
        {relatives.map(({ individual: relative, qualifier }) => (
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
            {qualifier && <span className={styles.qualifier}> ({qualifier})</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function IndividualDetails({
  individual,
  sosaNumbers,
  isSosaRoot,
  onSetSosaRoot,
  relatives,
  citedSources,
  onSelect,
}: IndividualDetailsProps) {
  const facts: [string, string][] = [
    ...(sosaNumbers ? [['Sosa', sosaLabel(sosaNumbers)] as [string, string]] : []),
    ['Sex', SEX_LABELS[individual.sex]],
    ...individual.events.map((event): [string, string] => [
      EVENT_LABELS[event.type],
      formatEvent(event),
    ]),
  ];

  return (
    <article className={styles.details} aria-labelledby="individual-heading">
      <h2 id="individual-heading">{individual.name.full}</h2>
      {isSosaRoot ? (
        <p className={styles.qualifier}>Sosa root</p>
      ) : (
        <button
          type="button"
          onClick={() => {
            onSetSosaRoot(individual.id);
          }}
        >
          Set as Sosa root
        </button>
      )}
      <dl className={styles.facts}>
        {facts.map(([label, value], index) => (
          // Facts have no identity: several residences can share label and value.
          <div key={index}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <RelativeList
        title="Parents"
        relatives={relatives.parents.map(({ individual: parent, filiation, status }) => ({
          individual: parent,
          qualifier: [FILIATION_LABELS[filiation], status && STATUS_LABELS[status]]
            .filter(Boolean)
            .join(', '),
        }))}
        onSelect={onSelect}
      />
      <RelativeList
        title="Spouses"
        relatives={relatives.spouses.map((spouse) => ({ individual: spouse }))}
        onSelect={onSelect}
      />
      <RelativeList
        title="Children"
        relatives={relatives.children.map(({ individual: child, status }) => ({
          individual: child,
          qualifier: status && STATUS_LABELS[status],
        }))}
        onSelect={onSelect}
      />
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
      <CitedSourceList citedSources={citedSources} />
    </article>
  );
}
