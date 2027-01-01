import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 2;
/** Mouse wheels send much larger steps than trackpad pinches. */
const MAX_WHEEL_STEP = 25;
const WHEEL_SENSITIVITY = 0.01;

interface Size {
  readonly width: number;
  readonly height: number;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

/** What must stay under the same point of the viewport while the zoom changes. */
interface FixedPoint {
  readonly content: Point;
  readonly viewport: Point;
}

interface Zoom {
  readonly zoom: number;
  readonly zoomBy: (factor: number) => void;
  readonly zoomToFit: () => void;
}

const clampZoom = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

/**
 * Zooms the content of a scrollable viewport, also with Ctrl or Cmd and the mouse wheel.
 *
 * @param contentTop unscaled height above the zoomed content
 */
export function useZoom(
  viewportRef: RefObject<HTMLElement | null>,
  content: Size,
  contentTop: number,
): Zoom {
  const [zoom, setZoom] = useState(1);
  const fixedPointRef = useRef<FixedPoint>(undefined);

  const zoomAround = (point: Point | undefined, factor: number) => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }
    const { x, y } = point ?? {
      x: viewport.clientWidth / 2,
      y: (viewport.clientHeight + contentTop) / 2,
    };
    fixedPointRef.current = {
      content: {
        x: (viewport.scrollLeft + x) / zoom,
        y: (viewport.scrollTop + y - contentTop) / zoom,
      },
      viewport: { x, y },
    };
    setZoom((current) => clampZoom(current * factor));
  };

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const fixedPoint = fixedPointRef.current;
    if (viewport && fixedPoint) {
      viewport.scrollLeft = fixedPoint.content.x * zoom - fixedPoint.viewport.x;
      viewport.scrollTop = fixedPoint.content.y * zoom + contentTop - fixedPoint.viewport.y;
      fixedPointRef.current = undefined;
    }
  }, [viewportRef, zoom, contentTop]);

  const handleWheel = useEffectEvent((event: WheelEvent) => {
    if (!event.ctrlKey && !event.metaKey) {
      return;
    }
    event.preventDefault();
    const bounds = viewportRef.current?.getBoundingClientRect();
    const step = Math.max(-MAX_WHEEL_STEP, Math.min(MAX_WHEEL_STEP, event.deltaY));
    zoomAround(
      bounds && { x: event.clientX - bounds.left, y: event.clientY - bounds.top },
      Math.exp(-step * WHEEL_SENSITIVITY),
    );
  });

  useEffect(() => {
    const viewport = viewportRef.current;
    const listener = (event: WheelEvent) => {
      handleWheel(event);
    };
    // React listens to wheel events passively, which cannot prevent the zoom of the whole page.
    viewport?.addEventListener('wheel', listener, { passive: false });
    return () => {
      viewport?.removeEventListener('wheel', listener);
    };
  }, [viewportRef]);

  return {
    zoom,
    zoomBy: (factor) => {
      zoomAround(undefined, factor);
    },
    zoomToFit: () => {
      const viewport = viewportRef.current;
      if (viewport) {
        const fitting = Math.min(
          viewport.clientWidth / content.width,
          (viewport.clientHeight - contentTop) / content.height,
        );
        setZoom(clampZoom(Math.min(1, fitting)));
      }
    },
  };
}
