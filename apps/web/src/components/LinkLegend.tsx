import type { FiliationStatus } from '@sosaic/gedcom';
import styles from './LinkLegend.module.css';

function LinkSample({
  className,
  status,
}: {
  readonly className?: string | undefined;
  readonly status?: FiliationStatus;
}) {
  return (
    <svg className={styles.sample} width="32" height="8" aria-hidden="true">
      <path d="M0 4H32" className={className} data-status={status} />
    </svg>
  );
}

export function LinkLegend({
  statuses,
  showsHighlightedLinks,
}: {
  /** Statuses of the links shown. */
  readonly statuses: ReadonlySet<FiliationStatus | undefined>;
  readonly showsHighlightedLinks: boolean;
}) {
  return (
    <ul className={styles.legend} aria-label="Legend">
      <li>
        <LinkSample />
        Child and parents
      </li>
      <li>
        <LinkSample className={styles.skippingLink} />
        Also child and parents: the gap keeps spouses in the same column
      </li>
      {statuses.has('challenged') && (
        <li>
          <LinkSample status="challenged" />
          Challenged filiation, light pattern on ancestors
        </li>
      )}
      {statuses.has('disproven') && (
        <li>
          <LinkSample status="disproven" />
          Disproven filiation, heavy pattern on ancestors
        </li>
      )}
      {showsHighlightedLinks && (
        <li>
          <LinkSample className={styles.highlightedLink} />
          Parents and path to the Sosa root
        </li>
      )}
    </ul>
  );
}
