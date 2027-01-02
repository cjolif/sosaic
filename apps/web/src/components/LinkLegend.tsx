import styles from './LinkLegend.module.css';

function LinkSample({ className }: { readonly className?: string | undefined }) {
  return (
    <svg className={styles.sample} width="32" height="8" aria-hidden="true">
      <path d="M0 4H32" className={className} />
    </svg>
  );
}

export function LinkLegend({ showsHighlightedLinks }: { readonly showsHighlightedLinks: boolean }) {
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
      {showsHighlightedLinks && (
        <li>
          <LinkSample className={styles.highlightedLink} />
          Parents and path to the Sosa root
        </li>
      )}
    </ul>
  );
}
