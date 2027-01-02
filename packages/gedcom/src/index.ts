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
  Repository,
  Sex,
  Source,
  SourceCitation,
  SourceLocation,
} from './family-tree.js';
export { compareCalendarDates, eventDateSortKey } from './event-date-order.js';
export {
  computeSosaNumbers,
  findPathToSosaRoot,
  findPedigreeCollapse,
  MAX_SOSA_NUMBERS_PER_INDIVIDUAL,
  mostRecentlyBorn,
  type ParentLink,
  type PedigreeCollapse,
  sosaGeneration,
  type SosaNumbers,
} from './sosa.js';
export { datedBirth, datedDeath } from './vital-events.js';
