import { CITATION_QUALITIES, type CitationQuality, type Individual } from './family-tree.js';

/**
 * The best quality among the sources cited for an individual and their life events, or undefined
 * when none is rated.
 */
export function evidenceQuality({
  sourceCitations,
  events,
}: Individual): CitationQuality | undefined {
  const qualities = new Set(
    [...sourceCitations, ...events.flatMap((event) => event.sourceCitations ?? [])].map(
      ({ quality }) => quality,
    ),
  );
  return CITATION_QUALITIES.findLast((quality) => qualities.has(quality));
}
