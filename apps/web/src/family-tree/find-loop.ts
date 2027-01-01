/**
 * Finds a loop in an ancestry. Each item of the returned loop is followed by one of its parents,
 * and the first item is a parent of the last one.
 */
export function findLoop<T>(
  items: Iterable<T>,
  parentsOf: (item: T) => Iterable<T>,
): readonly T[] | undefined {
  const loopFree = new Set<T>();

  for (const start of items) {
    // An explicit stack, because a recursive search could overflow on very deep family trees.
    const path = loopFree.has(start) ? [] : [{ item: start, parents: iterate(parentsOf(start)) }];
    const onPath = new Set([start]);

    for (let current = path.at(-1); current; current = path.at(-1)) {
      const next = current.parents.next();
      if (next.done) {
        path.pop();
        onPath.delete(current.item);
        loopFree.add(current.item);
      } else if (onPath.has(next.value)) {
        const items = path.map(({ item }) => item);
        return items.slice(items.indexOf(next.value));
      } else if (!loopFree.has(next.value)) {
        path.push({ item: next.value, parents: iterate(parentsOf(next.value)) });
        onPath.add(next.value);
      }
    }
  }
  return undefined;
}

function iterate<T>(items: Iterable<T>): Iterator<T, undefined> {
  return items[Symbol.iterator]() as Iterator<T, undefined>;
}
