import type { EventDate, Individual, LifeEventType } from '@sosaic/gedcom';

/** Year-level label of an event date, e.g. "1890", "c. 1895", "1900–1910". */
export function yearLabel(date: EventDate): string {
  switch (date.kind) {
    case 'exact':
      return String(date.date.year);
    case 'about':
    case 'calculated':
    case 'estimated':
      return `c. ${date.date.year}`;
    case 'before':
      return `bef. ${date.date.year}`;
    case 'after':
      return `aft. ${date.date.year}`;
    case 'from':
      return `from ${date.date.year}`;
    case 'to':
      return `to ${date.date.year}`;
    case 'between':
    case 'fromTo':
      return date.start.year === date.end.year
        ? String(date.start.year)
        : `${date.start.year}–${date.end.year}`;
    case 'unparsed':
      return date.text;
  }
}

/**
 * Event types giving each end of a lifespan, best first, with the prefix marking a substitute.
 * Parish registers often record only the baptism and the burial.
 */
const BIRTH_EVENTS: readonly [LifeEventType, string][] = [
  ['birth', ''],
  ['baptism', 'bp. '],
  ['christening', 'chr. '],
];
const DEATH_EVENTS: readonly [LifeEventType, string][] = [
  ['death', ''],
  ['burial', 'bur. '],
];

function endLabel(
  { events }: Individual,
  candidates: readonly [LifeEventType, string][],
): string | undefined {
  for (const [type, prefix] of candidates) {
    const date = events.find((event) => event.type === type && event.date)?.date;
    if (date) {
      return `${prefix}${yearLabel(date)}`;
    }
  }
  return undefined;
}

/** Short "birth – death" label, e.g. "1890 – 1960", "c. 1895 –" or "bp. 1890 – bur. 1960". */
export function lifespan(individual: Individual): string {
  const birth = endLabel(individual, BIRTH_EVENTS);
  const death = endLabel(individual, DEATH_EVENTS);
  if (birth === undefined && death === undefined) {
    return '';
  }
  return `${birth ?? '?'} – ${death ?? ''}`.trim();
}
