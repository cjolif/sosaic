import type { FamilyTree } from '@sosaic/gedcom';
import {
  type CSSProperties,
  type KeyboardEvent,
  memo,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
} from 'react';
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  type ChildLink,
  GENERATION_WIDTH,
  type GenerationLayout,
  type IndividualCard,
  layOutGenerations,
} from '../family-tree/generation-layout';
import styles from './GenerationView.module.css';
import { lifespan } from './lifespan';
import { LinkLegend } from './LinkLegend';
import { type Area, intersects, useVisibleArea } from './use-visible-area';
import { useZoom } from './use-zoom';

interface GenerationViewProps {
  readonly familyTree: FamilyTree;
  readonly selectedId: string | undefined;
  readonly onSelect: (id: string) => void;
}

const HEADER_HEIGHT = 40;
const MARGIN = 24;
const CONTENT_TOP = HEADER_HEIGHT + MARGIN;
const ZOOM_STEP = 1.25;
/** Absorbs the rounding of scroll positions by browsers. */
const SCROLL_TOLERANCE = 0.01;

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

const Links = memo(function Links({
  layout,
  visibleArea,
}: {
  readonly layout: GenerationLayout;
  readonly visibleArea: Area;
}) {
  return (
    <svg className={styles.links} width={layout.width} height={layout.height} aria-hidden="true">
      {layout.links.map((link, index) =>
        intersects(linkArea(link), visibleArea) ? (
          <path
            key={index}
            d={linkPath(link)}
            className={link.skipsGenerations ? styles.skippingLink : undefined}
          />
        ) : null,
      )}
    </svg>
  );
});

const Card = memo(function Card({
  card: { individual, generation, x, y },
  selected,
  onSelect,
}: {
  readonly card: IndividualCard;
  readonly selected: boolean;
  readonly onSelect: (id: string) => void;
}) {
  return (
    <button
      type="button"
      className={styles.card}
      style={{ ...generationColor(generation), left: x, top: y }}
      aria-pressed={selected}
      title={individual.name.full}
      onClick={() => {
        onSelect(individual.id);
      }}
    >
      <span className={styles.name}>{individual.name.full}</span>
      <span className={styles.lifespan}>{lifespan(individual)}</span>
    </button>
  );
});

export function GenerationView({ familyTree, selectedId, onSelect }: GenerationViewProps) {
  const layout = useMemo(() => layOutGenerations(familyTree), [familyTree]);
  const viewportRef = useRef<HTMLDivElement>(null);
  const { zoom, zoomBy, zoomToFit } = useZoom(viewportRef, layout, CONTENT_TOP);
  const visibleArea = useVisibleArea(viewportRef, zoom);
  // The selected individual stays rendered, so that scrolling away does not lose the focus.
  const renderedCards = layout.cards.filter(
    ({ individual, x, y }) =>
      individual.id === selectedId ||
      intersects({ left: x, right: x + CARD_WIDTH, top: y, bottom: y + CARD_HEIGHT }, visibleArea),
  );
  const generations = Array.from({ length: layout.generationCount }, (_, index) => index + 1);
  const columnWidth = GENERATION_WIDTH * zoom;

  const reveal = useEffectEvent((individualId: string | undefined) => {
    const viewport = viewportRef.current;
    const card =
      layout.cards.find(({ individual }) => individual.id === individualId) ??
      // The family going back the furthest is at the top.
      layout.cards
        .filter(({ generation }) => generation === 1)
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

  useEffect(() => {
    reveal(selectedId);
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
          <output className={styles.zoom}>{Math.round(zoom * 100)}%</output>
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
        <LinkLegend />
      </div>
      <div
        ref={viewportRef}
        className={styles.viewport}
        role="region"
        aria-label="Family tree by generation"
        tabIndex={0}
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
                left: (generation - 1) * columnWidth,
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
            <Links layout={layout} visibleArea={visibleArea} />
            {renderedCards.map((card) => (
              <Card
                key={card.individual.id}
                card={card}
                selected={card.individual.id === selectedId}
                onSelect={onSelect}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
