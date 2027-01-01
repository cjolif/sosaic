export type {
  CalendarDate,
  ChildInFamily,
  EventDate,
  Family,
  FamilyTree,
  Filiation,
  GedcomHeader,
  Individual,
  LifeEvent,
  LifeEventType,
  PersonalName,
  Sex,
} from './family-tree.js';
export { GedcomParseError } from './gedcom-parse-error.js';
export { parseFamilyTree } from './parse-family-tree.js';
export { compareCalendarDates, eventDateSortKey } from './event-date-order.js';
export {
  computeSosaNumbers,
  MAX_SOSA_NUMBERS_PER_INDIVIDUAL,
  mostRecentlyBorn,
  sosaGeneration,
  type SosaNumbers,
} from './sosa.js';
export { datedBirth, datedDeath } from './vital-events.js';
