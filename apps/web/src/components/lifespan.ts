import {
  datedBirth,
  datedDeath,
  type EventDate,
  type Individual,
  type LifeEvent,
  type LifeEventType,
} from '@sosaic/gedcom';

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

/** Marks a baptism, christening or burial standing in for a birth or death. */
const SUBSTITUTE_PREFIXES: Partial<Record<LifeEventType, string>> = {
  baptism: 'bp. ',
  christening: 'chr. ',
  burial: 'bur. ',
};

function endLabel(event: LifeEvent | undefined): string | undefined {
  return event?.date && `${SUBSTITUTE_PREFIXES[event.type] ?? ''}${yearLabel(event.date)}`;
}

/** Short "birth – death" label, e.g. "1890 – 1960", "c. 1895 –" or "bp. 1890 – bur. 1960". */
export function lifespan(individual: Individual): string {
  const birth = endLabel(datedBirth(individual));
  const death = endLabel(datedDeath(individual));
  if (birth === undefined && death === undefined) {
    return '';
  }
  return `${birth ?? '?'} – ${death ?? ''}`.trim();
}
