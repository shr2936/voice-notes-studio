import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent } from 'react';
import type { Recording } from '../core/db';
import { visibleIndexes } from '../core/virtual';
import { useI18n } from '../i18n';

const ROW_HEIGHT = 56;

interface Props {
  items: Recording[];
  selectedId: string | null;
  onSelect(id: string): void;
  onPlay(id: string): void;
  onRename(): void;
  onDelete(id: string): void;
}

export interface ListHandle {
  focus(): void;
}

/**
 * A virtualized single-select listbox. Focus stays on the container and the active row is
 * referenced by aria-activedescendant, so rows can be unmounted without ever losing focus.
 * aria-setsize/posinset tell assistive tech the true size of the windowed list.
 */
export const RecordingList = forwardRef<ListHandle, Props>(function RecordingList(
  { items, selectedId, onSelect, onPlay, onRename, onDelete },
  ref,
) {
  const t = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(400);
  const active = Math.max(0, items.findIndex((r) => r.id === selectedId));

  useImperativeHandle(ref, () => ({ focus: () => box.current?.focus() }), []);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setHeight(entry!.contentRect.height));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const reveal = useCallback((index: number) => {
    const el = box.current!;
    const top = index * ROW_HEIGHT;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + ROW_HEIGHT > el.scrollTop + el.clientHeight) el.scrollTop = top + ROW_HEIGHT - el.clientHeight;
  }, []);

  // Keep the selection visible when it is changed from outside, e.g. a new recording.
  useEffect(() => {
    if (selectedId) reveal(active);
  }, [selectedId, active, reveal]);

  const onKeyDown = (event: KeyboardEvent) => {
    const current = items[active];
    if (!current) return;
    const page = Math.max(1, Math.floor(height / ROW_HEIGHT) - 1);
    const moves: Record<string, number> = {
      ArrowDown: active + 1,
      ArrowUp: active - 1,
      PageDown: active + page,
      PageUp: active - page,
      Home: 0,
      End: items.length - 1,
    };
    if (event.key in moves) {
      const next = Math.max(0, Math.min(items.length - 1, moves[event.key]!));
      onSelect(items[next]!.id);
      reveal(next);
    } else if (event.key === 'Enter' || event.key === ' ') onPlay(current.id);
    else if (event.key === 'F2') onRename();
    else if (event.key === 'Delete') onDelete(current.id);
    else return;
    event.preventDefault();
  };

  const indexes = visibleIndexes(
    { scrollTop, viewportHeight: height, rowHeight: ROW_HEIGHT, count: items.length },
    active,
  );

  return (
    <div
      ref={box}
      className="list"
      role="listbox"
      tabIndex={0}
      aria-label={t.m.recordings}
      aria-describedby="list-help"
      aria-activedescendant={items[active] ? `rec-${items[active].id}` : undefined}
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      onKeyDown={onKeyDown}
      onFocus={() => !selectedId && items[0] && onSelect(items[0].id)}
    >
      <div style={{ height: items.length * ROW_HEIGHT }} className="list-spacer" role="presentation">
        {indexes.map((i) => {
          const item = items[i]!;
          return (
            <div
              key={item.id}
              id={`rec-${item.id}`}
              role="option"
              aria-selected={item.id === selectedId}
              aria-setsize={items.length}
              aria-posinset={i + 1}
              className="row"
              style={{ top: i * ROW_HEIGHT, height: ROW_HEIGHT }}
              onClick={() => onSelect(item.id)}
              onDoubleClick={() => onPlay(item.id)}
            >
              {/* bdi isolates a name's own direction without changing the row's alignment. */}
              <span className="row-name">
                <bdi>{item.name}</bdi>
              </span>
              <span className="row-meta">
                {t.date(item.createdAt)} · {t.duration(item.durationMs)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
});
