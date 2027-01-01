import { type RefObject, useCallback, useMemo, useSyncExternalStore } from 'react';

/** The area only changes when scrolling reaches another tile, which limits rendering. */
const TILE_SIZE = 1000;

export interface Area {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export function intersects(a: Area, b: Area): boolean {
  return a.left <= b.right && a.right >= b.left && a.top <= b.bottom && a.bottom >= b.top;
}

/** Returns the unscaled content area shown by a scrollable viewport, with a margin around it. */
export function useVisibleArea(viewportRef: RefObject<HTMLElement | null>, zoom: number): Area {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const viewport = viewportRef.current;
      if (!viewport) {
        return () => undefined;
      }
      const resizeObserver = new ResizeObserver(onChange);
      resizeObserver.observe(viewport);
      viewport.addEventListener('scroll', onChange, { passive: true });
      return () => {
        resizeObserver.disconnect();
        viewport.removeEventListener('scroll', onChange);
      };
    },
    [viewportRef],
  );

  // A string, because snapshots are compared by identity.
  const tiles = useSyncExternalStore(subscribe, () => {
    const {
      scrollLeft = 0,
      scrollTop = 0,
      clientWidth = 0,
      clientHeight = 0,
    } = viewportRef.current ?? {};
    const tile = (position: number) => Math.floor(position / zoom / TILE_SIZE);
    return [
      tile(scrollLeft) - 1,
      tile(scrollLeft + clientWidth) + 2,
      tile(scrollTop) - 1,
      tile(scrollTop + clientHeight) + 2,
    ].join(' ');
  });

  return useMemo(() => {
    const [left = 0, right = 0, top = 0, bottom = 0] = tiles
      .split(' ')
      .map((tile) => Number(tile) * TILE_SIZE);
    return { left, right, top, bottom };
  }, [tiles]);
}
