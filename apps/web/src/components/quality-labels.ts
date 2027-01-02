import type { CitationQuality } from '@sosaic/gedcom';

export const QUALITY_LABELS: Record<CitationQuality, string> = {
  unreliable: 'unreliable evidence',
  questionable: 'questionable evidence',
  secondary: 'secondary evidence',
  primary: 'primary evidence',
};
