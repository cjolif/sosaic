import type { Individual } from '@sosaic/gedcom';

/** Short "birth – death" label from the GEDCOM date phrases, e.g. "1890 – 1960". */
export function lifespan({ birth, death }: Individual): string {
  if (!birth?.date && !death?.date) {
    return '';
  }
  return `${birth?.date ?? '?'} – ${death?.date ?? ''}`.trim();
}
