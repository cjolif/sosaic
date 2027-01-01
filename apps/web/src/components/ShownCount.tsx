import styles from './ShownCount.module.css';

interface ShownCountProps {
  readonly shown: number;
  readonly total: number;
}

/** How many individuals are shown out of the whole family tree, e.g. "12 / 987 individuals". */
export function ShownCount({ shown, total }: ShownCountProps) {
  return (
    <span className={styles.count} aria-live="polite">
      {shown} / {total} {total === 1 ? 'individual' : 'individuals'}
    </span>
  );
}
