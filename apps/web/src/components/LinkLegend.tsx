import styles from './LinkLegend.module.css';

function LinkSample({ skipsGenerations = false }: { readonly skipsGenerations?: boolean }) {
  return (
    <svg className={styles.sample} width="32" height="8" aria-hidden="true">
      <path d="M0 4H32" className={skipsGenerations ? styles.skippingLink : undefined} />
    </svg>
  );
}

export function LinkLegend() {
  return (
    <ul className={styles.legend} aria-label="Legend">
      <li>
        <LinkSample />
        Child and parents
      </li>
      <li>
        <LinkSample skipsGenerations />
        Also child and parents: the gap keeps spouses in the same column
      </li>
    </ul>
  );
}
