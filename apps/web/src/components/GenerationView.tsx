import {
  evidenceQuality,
  type FamilyTree,
  findPathToSosaRoot,
  findPedigreeCollapse,
  type ParentLink,
} from '@sosaic/gedcom';
import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  memo,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react';
import { type AncestorDoubt, findDoubtfulAncestors } from '../family-tree/doubtful-ancestors';
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  type ChildLink,
  GENERATION_WIDTH,
  type GenerationLayout,
  type IndividualCard,
  layOutGenerations,
  type LayoutRestriction,
} from '../family-tree/generation-layout';
import styles from './GenerationView.module.css';
import { lifespan } from './lifespan';
import { LinkLegend } from './LinkLegend';
import { QUALITY_LABELS } from './quality-labels';
import { QualityLegend } from './QualityLegend';
import { ShownCount } from './ShownCount';
import { type Area, intersects, useVisibleArea } from './use-visible-area';
import { useZoom } from './use-zoom';

interface GenerationViewProps {
  readonly familyTree: FamilyTree;
  readonly sosaRootId: string | undefined;
  readonly selectedId: string | undefined;
  /** Called without id to unselect. */
  readonly onSelect: (id: string | undefined) => void;
}

/** What the tree shows besides everyone. */
type Restriction =
  | { readonly descendantsOf: string }
  | { readonly pedigreeCollapse: true }
  | { readonly withoutDoubtfulAncestors: true };

const HEADER_HEIGHT = 40;
const MARGIN = 24;
const CONTENT_TOP = HEADER_HEIGHT + MARGIN;
const ZOOM_STEP = 1.25;
/** Absorbs the rounding of scroll positions by browsers. */
const SCROLL_TOLERANCE = 0.01;

const DOUBT_LABELS: Record<AncestorDoubt, string> = {
  challenged: 'ancestor through a challenged filiation',
  disproven: 'ancestor through a disproven filiation',
};

/** Multiples of the golden angle keep the hues of neighboring generations far apart. */
function generationColor(generation: number): CSSProperties {
  return { '--generation-hue': ((generation * 137.508) % 360).toFixed(1) } as CSSProperties;
}

function linkPath({ points }: ChildLink): string {
  return points
    .map(({ x, y }, index) => {
      const previous = points[index - 1];
      if (!previous) {
        return `M${x} ${y}`;
      }
      const middle = (previous.x + x) / 2;
      return `C${middle} ${previous.y} ${middle} ${y} ${x} ${y}`;
    })
    .join('');
}

function linkArea({ points }: ChildLink): Area {
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}

/** The links from an individual to their parents, and those on their path to the Sosa root. */
function linksToHighlight(
  links: readonly ChildLink[],
  individualId: string,
  pathToSosaRoot: readonly ParentLink[],
): ReadonlySet<ChildLink> {
  const pathByChild = Map.groupBy(pathToSosaRoot, ({ childId }) => childId);
  const isOnPath = (link: ChildLink) =>
    pathByChild
      .get(link.childId)
      ?.some(
        ({ familyId, parentId }) => familyId === link.familyId && link.parentIds.includes(parentId),
      );
  return new Set(links.filter((link) => link.childId === individualId || isOnPath(link)));
}

const Links = memo(function Links({
  layout,
  highlighted,
  visibleArea,
}: {
  readonly layout: GenerationLayout;
  readonly highlighted: ReadonlySet<ChildLink>;
  readonly visibleArea: Area;
}) {
  const visibleLinks = layout.links
    .map((link, index) => ({ link, index, isHighlighted: highlighted.has(link) }))
    .filter(({ link }) => intersects(linkArea(link), visibleArea))
    // Drawn last, highlighted links stay above the links they cross.
    .sort((a, b) => Number(a.isHighlighted) - Number(b.isHighlighted));
  return (
    <svg className={styles.links} width={layout.width} height={layout.height} aria-hidden="true">
      {visibleLinks.map(({ link, index, isHighlighted }) => (
        <path
          key={index}
          d={linkPath(link)}
          data-status={link.status}
          className={[
            link.skipsGenerations && styles.skippingLink,
            isHighlighted && styles.highlightedLink,
          ]
            .filter(Boolean)
            .join(' ')}
        />
      ))}
    </svg>
  );
});

const Card = memo(function Card({
  card: { individual, generation, x, y },
  selected,
  meetingPoint,
  doubt,
  onSelect,
  onShowDescendants,
}: {
  readonly card: IndividualCard;
  readonly selected: boolean;
  /** Lines of descent of the Sosa root meet on this individual. */
  readonly meetingPoint: boolean;
  readonly doubt: AncestorDoubt | undefined;
  readonly onSelect: (id: string) => void;
  readonly onShowDescendants: (id: string) => void;
}) {
  const quality = evidenceQuality(individual);
  const labels = [quality && QUALITY_LABELS[quality], doubt && DOUBT_LABELS[doubt]].filter(
    (label) => label !== undefined,
  );
  return (
    <button
      type="button"
      className={meetingPoint ? `${styles.card} ${styles.meetingPoint}` : styles.card}
      style={{ ...generationColor(generation), left: x, top: y }}
      data-quality={quality}
      data-doubt={doubt}
      aria-pressed={selected}
      title={[individual.name.full, ...labels].join(', ')}
      onClick={(event) => {
        if (event.ctrlKey || event.metaKey) {
          onShowDescendants(individual.id);
        } else {
          onSelect(individual.id);
        }
      }}
      onContextMenu={(event) => {
        // macOS turns Ctrl + click into a request for the context menu.
        if (event.ctrlKey) {
          event.preventDefault();
          onShowDescendants(individual.id);
        }
      }}
    >
      <span className={styles.name}>{individual.name.full}</span>
      <span className={styles.lifespan}>{lifespan(individual)}</span>
      {labels.map((label) => (
        <span key={label} className={styles.visuallyHidden}>
          , {label}
        </span>
      ))}
      {meetingPoint && <span className={styles.visuallyHidden}>, lines of descent meet here</span>}
    </button>
  );
});

export function GenerationView({
  familyTree,
  sosaRootId,
  selectedId,
  onSelect,
}: GenerationViewProps) {
  // Remembers the family tree too: another file can use the same ids.
  const [restricted, setRestricted] = useState<{
    familyTree: FamilyTree;
    restriction: Restriction;
  }>();
  const restriction = restricted?.familyTree === familyTree ? restricted.restriction : undefined;
  const ancestorId =
    restriction && 'descendantsOf' in restriction ? restriction.descendantsOf : undefined;
  const showsPedigreeCollapse = restriction !== undefined && 'pedigreeCollapse' in restriction;
  const pedigreeCollapse = useMemo(
    () =>
      showsPedigreeCollapse && sosaRootId !== undefined
        ? findPedigreeCollapse(familyTree, sosaRootId)
        : undefined,
    [familyTree, sosaRootId, showsPedigreeCollapse],
  );
  const hidesDoubtfulAncestors =
    restriction !== undefined && 'withoutDoubtfulAncestors' in restriction;
  const doubtfulAncestors = useMemo(
    () => findDoubtfulAncestors(familyTree, sosaRootId),
    [familyTree, sosaRootId],
  );
  const layoutRestriction = useMemo((): LayoutRestriction | undefined => {
    if (ancestorId !== undefined) {
      return { descendantsOf: ancestorId };
    }
    if (hidesDoubtfulAncestors && doubtfulAncestors.size > 0) {
      const ids = familyTree.individuals.map(({ id }) => id);
      return { individualIds: new Set(ids.filter((id) => !doubtfulAncestors.has(id))) };
    }
    return pedigreeCollapse && pedigreeCollapse.individualIds.size > 0
      ? { individualIds: pedigreeCollapse.individualIds }
      : undefined;
  }, [familyTree, ancestorId, pedigreeCollapse, hidesDoubtfulAncestors, doubtfulAncestors]);
  const layout = useMemo(
    () => layOutGenerations(familyTree, layoutRestriction),
    [familyTree, layoutRestriction],
  );
  const showsQuality = layout.cards.some(
    ({ individual }) => evidenceQuality(individual) !== undefined,
  );
  const highlightedLinks = useMemo(
    () =>
      selectedId === undefined
        ? new Set<ChildLink>()
        : linksToHighlight(
            layout.links,
            selectedId,
            sosaRootId === undefined ? [] : findPathToSosaRoot(familyTree, sosaRootId, selectedId),
          ),
    [familyTree, sosaRootId, selectedId, layout],
  );
  const ancestorCard = layout.cards.find(({ individual }) => individual.id === ancestorId);
  const sosaRootName = familyTree.individuals.find(({ id }) => id === sosaRootId)?.name.full;

  const showDescendants = useCallback(
    (id: string) => {
      setRestricted({ familyTree, restriction: { descendantsOf: id } });
      onSelect(id);
    },
    [familyTree, onSelect],
  );

  // The details panel can select a relative who is hidden.
  if (
    layoutRestriction &&
    selectedId !== undefined &&
    !layout.cards.some(({ individual }) => individual.id === selectedId)
  ) {
    setRestricted(undefined);
  }

  const viewportRef = useRef<HTMLDivElement>(null);
  const { zoom, zoomBy, zoomToFit } = useZoom(viewportRef, layout, CONTENT_TOP);
  const visibleArea = useVisibleArea(viewportRef, zoom);
  // The selected individual stays rendered, so that scrolling away does not lose the focus.
  const renderedCards = layout.cards.filter(
    ({ individual, x, y }) =>
      individual.id === selectedId ||
      intersects({ left: x, right: x + CARD_WIDTH, top: y, bottom: y + CARD_HEIGHT }, visibleArea),
  );
  const generations = Array.from(
    { length: layout.generationCount },
    (_, index) => layout.firstGeneration + index,
  );
  const columnWidth = GENERATION_WIDTH * zoom;

  const reveal = useEffectEvent((individualId: string | undefined) => {
    const viewport = viewportRef.current;
    const card =
      layout.cards.find(({ individual }) => individual.id === individualId) ??
      // The family going back the furthest is at the top.
      layout.cards
        .filter(({ generation }) => generation === layout.firstGeneration)
        .reduce<IndividualCard | undefined>(
          (highest, card) => (highest && highest.y <= card.y ? highest : card),
          undefined,
        );
    if (!viewport || !card) {
      return;
    }
    const left = card.x * zoom;
    const top = card.y * zoom + CONTENT_TOP;
    const isVisible =
      left >= viewport.scrollLeft &&
      left + CARD_WIDTH * zoom <= viewport.scrollLeft + viewport.clientWidth &&
      top >= viewport.scrollTop + HEADER_HEIGHT &&
      top + CARD_HEIGHT * zoom <= viewport.scrollTop + viewport.clientHeight;
    if (!isVisible) {
      viewport.scrollLeft = left - (viewport.clientWidth - CARD_WIDTH * zoom) / 2;
      viewport.scrollTop = top - (viewport.clientHeight - CARD_HEIGHT * zoom) / 2;
    }
  });

  const revealedLayoutRef = useRef<GenerationLayout>(undefined);
  useEffect(() => {
    // Unselecting leaves the view where it is.
    if (selectedId !== undefined || revealedLayoutRef.current !== layout) {
      revealedLayoutRef.current = layout;
      reveal(selectedId);
    }
  }, [layout, selectedId]);

  useEffect(() => {
    // Makes the arrow keys work right away.
    viewportRef.current?.focus({ preventScroll: true });
  }, []);

  const moveByGeneration = (direction: 1 | -1) => {
    const viewport = viewportRef.current;
    if (viewport) {
      const position = viewport.scrollLeft / columnWidth;
      const next =
        direction === 1
          ? Math.floor(position + SCROLL_TOLERANCE) + 1
          : Math.ceil(position - SCROLL_TOLERANCE) - 1;
      viewport.scrollLeft = next * columnWidth;
    }
  };

  const showEveryone = () => {
    setRestricted(undefined);
    // The button leading here disappears, and the keyboard shortcuts need the focus.
    viewportRef.current?.focus({ preventScroll: true });
  };

  const togglePedigreeCollapse = () => {
    if (showsPedigreeCollapse) {
      showEveryone();
      return;
    }
    setRestricted({ familyTree, restriction: { pedigreeCollapse: true } });
    // The root is always shown, unlike the individual selected so far.
    if (sosaRootId !== undefined) {
      onSelect(sosaRootId);
    }
  };

  const toggleDoubtfulAncestors = () => {
    if (hidesDoubtfulAncestors) {
      showEveryone();
      return;
    }
    setRestricted({ familyTree, restriction: { withoutDoubtfulAncestors: true } });
    // The focused individual may be hidden, and the keyboard shortcuts need the focus.
    viewportRef.current?.focus({ preventScroll: true });
    // Selecting a hidden individual shows everyone again.
    if (selectedId !== undefined && doubtfulAncestors.has(selectedId)) {
      onSelect(undefined);
    }
  };

  const shortcuts: Partial<Record<string, () => void>> = {
    ArrowLeft: () => {
      moveByGeneration(-1);
    },
    ArrowRight: () => {
      moveByGeneration(1);
    },
    '+': () => {
      zoomBy(ZOOM_STEP);
    },
    // The "+" key without Shift on many keyboards.
    '=': () => {
      zoomBy(ZOOM_STEP);
    },
    '-': () => {
      zoomBy(1 / ZOOM_STEP);
    },
    '0': zoomToFit,
    Escape: showEveryone,
    m: togglePedigreeCollapse,
    d: toggleDoubtfulAncestors,
  };

  const handleViewportClick = ({ target }: MouseEvent) => {
    if (selectedId !== undefined && target instanceof Element && !target.closest('button')) {
      onSelect(undefined);
    }
  };

  // Up and down are left to the browser, which scrolls the viewport.
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key.startsWith('Arrow')) {
      // Only the viewport scrolls, and the focused card may be removed once out of sight.
      viewportRef.current?.focus({ preventScroll: true });
    }
    const shortcut = shortcuts[event.key];
    if (shortcut && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      shortcut();
    }
  };

  return (
    <section className={styles.view} aria-label="Generations" onKeyDown={handleKeyDown}>
      <div className={styles.toolbar}>
        <div className={styles.zoomControls} role="group" aria-label="Zoom">
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => {
              zoomBy(1 / ZOOM_STEP);
            }}
          >
            −
          </button>
          <output className={styles.zoom} aria-label="Zoom level">
            {Math.round(zoom * 100)}%
          </output>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => {
              zoomBy(ZOOM_STEP);
            }}
          >
            +
          </button>
          <button type="button" onClick={zoomToFit}>
            Fit
          </button>
        </div>
        <LinkLegend
          statuses={new Set(layout.links.map(({ status }) => status))}
          showsHighlightedLinks={highlightedLinks.size > 0}
        />
        {showsQuality && <QualityLegend />}
        <ShownCount shown={layout.cards.length} total={familyTree.individuals.length} />
      </div>
      {ancestorCard && (
        <div className={styles.restriction}>
          <span role="status">Descendants of {ancestorCard.individual.name.full}</span>
          <button type="button" onClick={showEveryone}>
            Show everyone
          </button>
        </div>
      )}
      {showsPedigreeCollapse && (
        <div className={styles.restriction}>
          <span role="status">
            {sosaRootName === undefined
              ? 'No Sosa root: set one to see where its lines of descent meet'
              : pedigreeCollapse && pedigreeCollapse.meetingPointIds.size > 0
                ? `Where the lines of descent of ${sosaRootName} meet`
                : `${sosaRootName} descends from each ancestor through a single line`}
          </span>
          <button type="button" onClick={showEveryone}>
            Show everyone
          </button>
        </div>
      )}
      {hidesDoubtfulAncestors && (
        <div className={styles.restriction}>
          <span role="status">
            {doubtfulAncestors.size > 0
              ? 'Without the ancestors above a challenged or disproven filiation'
              : 'No ancestor is above a challenged or disproven filiation'}
          </span>
          <button type="button" onClick={showEveryone}>
            Show everyone
          </button>
        </div>
      )}
      <div
        ref={viewportRef}
        className={styles.viewport}
        role="region"
        aria-label="Family tree by generation"
        tabIndex={0}
        onClick={handleViewportClick}
      >
        <div
          className={styles.canvas}
          style={{
            width: layout.width * zoom,
            height: layout.height * zoom + CONTENT_TOP + MARGIN,
          }}
        >
          {generations.map((generation) => (
            <div
              key={generation}
              className={styles.column}
              style={{
                ...generationColor(generation),
                left: (generation - layout.firstGeneration) * columnWidth,
                width: columnWidth,
              }}
            >
              <h3 className={styles.header} style={{ height: HEADER_HEIGHT }}>
                <span className={styles.visuallyHidden}>Generation </span>
                {generation}
              </h3>
            </div>
          ))}
          <div className={styles.content} style={{ top: CONTENT_TOP, scale: zoom }}>
            <Links layout={layout} highlighted={highlightedLinks} visibleArea={visibleArea} />
            {renderedCards.map((card) => (
              <Card
                key={card.individual.id}
                card={card}
                selected={card.individual.id === selectedId}
                doubt={doubtfulAncestors.get(card.individual.id)}
                meetingPoint={pedigreeCollapse?.meetingPointIds.has(card.individual.id) ?? false}
                onSelect={onSelect}
                onShowDescendants={showDescendants}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
