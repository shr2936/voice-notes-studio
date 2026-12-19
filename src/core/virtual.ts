export interface ScrollWindow {
  scrollTop: number;
  viewportHeight: number;
  rowHeight: number;
  count: number;
  overscan?: number;
}

/**
 * Indexes to render for a fixed-row-height list. `pinned` (the active option) is always
 * included: aria-activedescendant must point at an element that exists in the DOM.
 */
export function visibleIndexes(
  { scrollTop, viewportHeight, rowHeight, count, overscan = 4 }: ScrollWindow,
  pinned = -1,
) {
  const first = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const last = Math.min(count - 1, Math.ceil((scrollTop + viewportHeight) / rowHeight) + overscan);
  const indexes: number[] = [];
  for (let i = first; i <= last; i++) indexes.push(i);
  if (pinned >= 0 && pinned < count) {
    if (pinned < first) indexes.unshift(pinned);
    else if (pinned > last) indexes.push(pinned);
  }
  return indexes;
}
