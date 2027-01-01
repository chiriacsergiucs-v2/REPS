// Drag in edit mode (F-098, ADR-033 decision 7, Task 760): an enhancement on top of the Move up and Move down buttons,
// which stay as the single-pointer alternative (WCAG 2.5.7). The widgets are not wrapped, so entering edit mode remounts
// none of them: the context lives here, beside the grid, and each toolbar gets its handle through a portal. A drop calls
// the same move as the buttons. Part of the edit chunk, so the start bundle does not carry the library (D-481).
import { useCallback, useLayoutEffect, useSyncExternalStore, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { tWidgets } from '@reps/i18n/widgets';
import { Icon } from '../../ui-kit/index.ts';
import type { WidgetPlacement } from '@reps/shared/dashboard';

// The place each toolbar offers for its handle, by widget id.
let slots: ReadonlyMap<string, HTMLElement> = new Map();
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function DragSlot({ widgetId }: { widgetId: string }): ReactElement {
  const ref = useCallback(
    (element: HTMLSpanElement | null) => {
      if (!element) return undefined;
      slots = new Map(slots).set(widgetId, element);
      listeners.forEach((l) => l());
      return () => {
        const next = new Map(slots);
        next.delete(widgetId);
        slots = next;
        listeners.forEach((l) => l());
      };
    },
    [widgetId],
  );
  return <span ref={ref} />;
}

const reducedMotion = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function Handle({
  id,
  title,
  slot,
  disabled,
}: {
  id: string;
  title: string;
  slot: HTMLElement;
  disabled: boolean;
}): ReactElement {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id,
    disabled,
    attributes: { roleDescription: tWidgets('dashboard.drag.role') },
    ...(reducedMotion() ? { transition: null } : {}),
  });
  // The widget's section is what moves; it is drawn by the grid, so it is styled here rather than re-rendered.
  useLayoutEffect(() => {
    setNodeRef(slot.closest('section'));
  }, [slot, setNodeRef]);
  useLayoutEffect(() => {
    const section = slot.closest('section');
    if (!section) return;
    section.style.transform = CSS.Translate.toString(transform) ?? '';
    section.style.transition = transition ?? '';
    section.style.position = isDragging ? 'relative' : '';
    section.style.zIndex = isDragging ? '1' : '';
    return () => {
      section.style.transform = '';
      section.style.transition = '';
      section.style.position = '';
      section.style.zIndex = '';
    };
  }, [slot, transform, transition, isDragging]);
  return (
    <button
      ref={setActivatorNodeRef}
      type="button"
      className="btn btn--secondary btn--icon"
      style={{ touchAction: 'none', cursor: 'grab' }}
      {...attributes}
      {...listeners}
      aria-label={tWidgets('dashboard.action', { action: tWidgets('dashboard.drag'), widget: title })}
    >
      <Icon name="grip" />
    </button>
  );
}

export function DragReorder({
  widgets,
  titleOf,
  disabled,
  onMove,
}: {
  widgets: readonly WidgetPlacement[];
  titleOf: (type: string) => string;
  disabled: boolean;
  onMove: (placement: WidgetPlacement, toIndex: number) => void;
}): ReactElement | null {
  const current = useSyncExternalStore(subscribe, () => slots);
  const sensors = useSensors(
    // A few pixels of travel first, so a tap on the handle is not a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      scrollBehavior: reducedMotion() ? 'auto' : 'smooth',
    }),
  );
  if (widgets.length < 2) return null;
  const at = (id: string | number) => widgets.findIndex((w) => w.id === id);
  const nameOf = (id: string | number) => {
    const widget = widgets[at(id)];
    return widget ? titleOf(widget.type) : '';
  };
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{
        // The moved widget's toolbar takes focus, as after the buttons.
        restoreFocus: false,
        screenReaderInstructions: { draggable: tWidgets('dashboard.drag.instructions') },
        announcements: {
          onDragStart: ({ active }) => tWidgets('dashboard.drag.start', { widget: nameOf(active.id) }),
          onDragOver: ({ active, over }) =>
            over
              ? tWidgets('dashboard.moved', {
                  widget: nameOf(active.id),
                  position: String(at(over.id) + 1),
                  total: String(widgets.length),
                })
              : undefined,
          // The drop is announced by the move itself, in the toast region.
          onDragEnd: () => undefined,
          onDragCancel: ({ active }) => tWidgets('dashboard.drag.cancelled', { widget: nameOf(active.id) }),
        },
      }}
      onDragEnd={({ active, over }) => {
        const widget = widgets[at(active.id)];
        if (widget && over && over.id !== active.id) onMove(widget, at(over.id));
      }}
    >
      <SortableContext items={widgets.map((w) => w.id)} strategy={rectSortingStrategy}>
        {widgets.map((w) => {
          const slot = current.get(w.id);
          return slot
            ? createPortal(<Handle id={w.id} title={titleOf(w.type)} slot={slot} disabled={disabled} />, slot, w.id)
            : null;
        })}
      </SortableContext>
    </DndContext>
  );
}
