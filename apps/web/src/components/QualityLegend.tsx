import { CITATION_QUALITIES } from '@sosaic/gedcom';
import { QUALITY_LABELS } from './quality-labels';
import styles from './QualityLegend.module.css';

/** Explains the colors of the individuals whose sources are rated. */
export function QualityLegend() {
  return (
    <ul className={styles.legend} aria-label="Best evidence">
      {CITATION_QUALITIES.map((quality) => (
        <li key={quality}>
          <span className={styles.sample} data-quality={quality} />
          {QUALITY_LABELS[quality]}
        </li>
      ))}
    </ul>
  );
}
