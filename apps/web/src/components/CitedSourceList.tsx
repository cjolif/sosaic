import type { CitationSubject, CitedSource } from '../family-tree/family-tree-index';
import styles from './CitedSourceList.module.css';
import { EVENT_LABELS } from './event-labels';
import { QUALITY_LABELS } from './quality-labels';

function subjectLabel(subject: CitationSubject): string {
  if (subject.of === 'individual') {
    return subject.event ? EVENT_LABELS[subject.event] : 'Individual';
  }
  const label = subject.event ? EVENT_LABELS[subject.event] : 'Family';
  return subject.spouse ? `${label} with ${subject.spouse.name.full}` : label;
}

function sourceName({ citation, source }: CitedSource): string {
  return 'description' in citation ? citation.description : (source?.title ?? 'Untitled source');
}

/** The author, publication, and repositories with their call number. */
function sourceDetails({ source, locations }: CitedSource): string {
  return [
    source?.author,
    source?.publication,
    ...locations.map(({ repository, callNumber }) =>
      [repository.name, callNumber].filter(Boolean).join(', '),
    ),
  ]
    .filter(Boolean)
    .join(' · ');
}

export function CitedSourceList({
  citedSources,
}: {
  readonly citedSources: readonly CitedSource[];
}) {
  if (citedSources.length === 0) {
    return null;
  }
  return (
    <div>
      <h3 id="sources-heading">Sources</h3>
      <ul className={styles.sources} aria-labelledby="sources-heading">
        {citedSources.map((citedSource, index) => {
          const details = sourceDetails(citedSource);
          const { page, quality } = citedSource.citation;
          // An individual can have several occupations citing the same page.
          const subjects = [...new Set(citedSource.subjects.map(subjectLabel))].join(', ');
          return (
            <li key={index}>
              {[sourceName(citedSource), page].filter(Boolean).join(', ')}
              <span className={styles.qualifier}>
                {' '}
                ({subjects}){quality && ` · ${QUALITY_LABELS[quality]}`}
              </span>
              {details && <div className={styles.qualifier}>{details}</div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
