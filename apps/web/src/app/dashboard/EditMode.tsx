// Edit mode of CMP-213 (F-098, ADR-033, Task 758; screens.md SCR-010 › Dashboard layout): the CMP-214 toolbar of each
// widget and the controls under the list. Every change is possible with buttons alone (AC-F098-02, WCAG 2.5.7); dragging
// (DragReorder, Task 760) is an enhancement. Each button's name holds
// the widget title (`k:dashboard.action`). Each change goes through the shared model (C-PL-06), is announced in the
// toast region and keeps focus on the moved widget's toolbar (AC-F098-03). CMP-215 AddWidgetSheet lists the types not
// yet present; at 24 widgets it adds nothing (AC-F098-13).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { tWidgets } from '@reps/i18n/widgets';
import {
  addWidget,
  configureWidget,
  MAX_WIDGETS,
  moveWidget,
  removeWidget,
  resizeWidget,
  type DashboardLayout,
  type EditError,
  type WidgetPlacement,
  type WidgetSize,
} from '@reps/shared/dashboard';
import { editablePreset, PRESET_IDS } from '@reps/shared/dashboard-presets';
import type { Result } from '@reps/shared/result';
import { afterDialogClosed, BottomSheet, Button, MenuButton, useToast } from '../../ui-kit/index.ts';
import { DragReorder, DragSlot } from './DragReorder.tsx';
import type { EditContext } from './edit-context.ts';
import { LayoutTools } from './LayoutTools.tsx';

const SIZE_KEY = {
  S: 'dashboard.size.small',
  M: 'dashboard.size.medium',
  L: 'dashboard.size.large',
} as const satisfies Record<WidgetSize, string>;

function apply(ctx: EditContext, next: Result<DashboardLayout, EditError>, announce: string, focusId: string | null) {
  // A sheet left open over a save: the controller ignores the change, so nothing is announced either.
  if (ctx.dashboard.saving) return null;
  if (!next.ok) return next.error;
  ctx.dashboard.change(next.value, focusId);
  return announce;
}

export function WidgetToolbar({
  ctx,
  placement,
  index,
}: {
  ctx: EditContext;
  placement: WidgetPlacement;
  index: number;
}): ReactElement {
  const toast = useToast();
  const ref = useRef<HTMLDivElement>(null);
  const [configuring, setConfiguring] = useState(false);
  const { layout, saving } = ctx.dashboard;
  const total = layout.widgets.length;
  const title = ctx.titleOf(placement.type);
  const spec = ctx.registry.find((s) => s.type === placement.type);
  const name = (action: string) => tWidgets('dashboard.action', { action, widget: title });
  const say = (outcome: EditError | string | null) => {
    if (typeof outcome === 'string') toast.show({ text: outcome, tone: 'info' });
  };

  // After a change the toolbar of the moved (or next) widget takes focus, once React has re-rendered the list. A fixed
  // widget left alone has no button, so its toolbar itself takes focus rather than losing it to the page.
  // Entering edit mode removes "Personalizează": the first widget's toolbar takes focus.
  useEffect(() => {
    if (index === 0 && document.activeElement === document.body) ref.current?.querySelector('button')?.focus();
    // Only when the toolbar appears, never after a move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { focus } = ctx.dashboard;
  useEffect(() => {
    if (focus?.widgetId !== placement.id) return;
    (ref.current?.querySelector<HTMLButtonElement>('button') ?? ref.current)?.focus();
  }, [focus, placement.id]);

  const move = (to: number) =>
    say(
      apply(
        ctx,
        moveWidget(layout, placement.id, to),
        tWidgets('dashboard.moved', { widget: title, position: String(to + 1), total: String(total) }),
        placement.id,
      ),
    );

  return (
    <div ref={ref} role="group" aria-label={title} tabIndex={-1} className="widget__toolbar">
      {index > 0 ? (
        <Button variant="secondary" icon="chevron-up" locked={saving} onPress={() => move(index - 1)}>
          <span className="visually-hidden">{name(tWidgets('dashboard.moveUp'))}</span>
        </Button>
      ) : null}
      {index < total - 1 ? (
        <Button variant="secondary" icon="chevron-down" locked={saving} onPress={() => move(index + 1)}>
          <span className="visually-hidden">{name(tWidgets('dashboard.moveDown'))}</span>
        </Button>
      ) : null}
      {spec && spec.sizes.length > 1 ? (
        <MenuButton
          locked={saving}
          label={name(tWidgets('dashboard.size'))}
          items={spec.sizes.map((size) => ({
            label: tWidgets(SIZE_KEY[size]),
            onSelect: () =>
              say(
                apply(
                  ctx,
                  resizeWidget(layout, ctx.registry, placement.id, size),
                  tWidgets('dashboard.resized', { widget: title, size: tWidgets(SIZE_KEY[size]) }),
                  placement.id,
                ),
              ),
          }))}
        />
      ) : null}
      {spec?.configKeys?.length && ctx.views[placement.type]?.configure ? (
        <Button variant="secondary" icon="pencil" locked={saving} onPress={() => setConfiguring(true)}>
          <span className="visually-hidden">{name(tWidgets('dashboard.configure'))}</span>
        </Button>
      ) : null}
      {spec?.removable ? (
        <Button
          variant="secondary"
          icon="close"
          locked={saving}
          onPress={() => {
            const neighbour = layout.widgets[index + 1] ?? layout.widgets[index - 1];
            say(
              apply(
                ctx,
                removeWidget(layout, ctx.registry, placement.id),
                tWidgets('dashboard.removed', { widget: title }),
                neighbour?.id ?? null,
              ),
            );
          }}
        >
          <span className="visually-hidden">{name(tWidgets('dashboard.remove'))}</span>
        </Button>
      ) : null}
      {total > 1 ? <DragSlot widgetId={placement.id} /> : null}
      <BottomSheet
        open={configuring}
        title={name(tWidgets('dashboard.configure'))}
        onClose={() => setConfiguring(false)}
      >
        {ctx.views[placement.type]?.configure?.((config) => {
          setConfiguring(false);
          say(
            apply(
              ctx,
              configureWidget(layout, ctx.registry, placement.id, config),
              tWidgets('dashboard.configured', { widget: title }),
              placement.id,
            ),
          );
        })}
      </BottomSheet>
    </div>
  );
}

/** A fresh placement id: the type for a singleton (one per layout), else the type and a short random suffix. */
function newWidgetId(type: string, singleton: boolean): string {
  return singleton ? type : `${type}-${crypto.randomUUID().slice(0, 8)}`;
}

export function EditControls({ ctx }: { ctx: EditContext }): ReactElement {
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [choosing, setChoosing] = useState<string | null>(null);
  const [presets, setPresets] = useState(false);
  const { dashboard, registry } = ctx;
  const present = new Set(dashboard.layout.widgets.map((w) => w.type));
  const available = registry.filter((spec) => !spec.singleton || !present.has(spec.type));
  const full = dashboard.layout.widgets.length >= MAX_WIDGETS;
  // With no widget there is no toolbar: the first control here takes the focus instead, when edit mode opens with none
  // and when the last one is removed.
  const empty = dashboard.layout.widgets.length === 0;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (empty && document.activeElement === document.body) box.current?.querySelector('button')?.focus();
  }, [empty]);

  const add = (type: string, config: Readonly<Record<string, string>> = {}) => {
    const spec = registry.find((s) => s.type === type);
    if (!spec || dashboard.saving) return;
    const id = newWidgetId(type, spec.singleton);
    const next = addWidget(dashboard.layout, registry, type, id, config);
    setAdding(false);
    setChoosing(null);
    if (!next.ok) {
      if (next.error.kind === 'too_many_widgets')
        toast.show({ text: tWidgets('dashboard.tooMany', { max: String(MAX_WIDGETS) }), tone: 'info' });
      return;
    }
    dashboard.change(next.value, id);
    toast.show({ text: tWidgets('dashboard.added', { widget: ctx.titleOf(type) }), tone: 'info' });
  };

  return (
    <>
      <div ref={box} className="dashboard__controls">
        <DragReorder
          widgets={dashboard.layout.widgets}
          titleOf={ctx.titleOf}
          disabled={dashboard.saving}
          onMove={(placement, to) => {
            const announce = tWidgets('dashboard.moved', {
              widget: ctx.titleOf(placement.type),
              position: String(to + 1),
              total: String(dashboard.layout.widgets.length),
            });
            const outcome = apply(ctx, moveWidget(dashboard.layout, placement.id, to), announce, placement.id);
            if (typeof outcome === 'string') toast.show({ text: outcome, tone: 'info' });
          }}
        />
        <Button variant="secondary" locked={dashboard.saving || !dashboard.canUndo} onPress={dashboard.undo}>
          {tWidgets('dashboard.undo')}
        </Button>
        <Button variant="secondary" locked={dashboard.saving || !dashboard.canRedo} onPress={dashboard.redo}>
          {tWidgets('dashboard.redo')}
        </Button>
        <LayoutTools ctx={ctx} />
        <Button variant="secondary" locked={dashboard.saving} onPress={() => setAdding(true)}>
          {tWidgets('dashboard.add')}
        </Button>
        {dashboard.layout.surface === 'client_home' ? (
          <Button variant="secondary" locked={dashboard.saving} onPress={() => setPresets(true)}>
            {tWidgets('dashboard.presets')}
          </Button>
        ) : null}
        <Button variant="text" locked={dashboard.saving} onPress={dashboard.reset}>
          {tWidgets('dashboard.reset')}
        </Button>
        <BottomSheet open={presets} title={tWidgets('dashboard.presets')} onClose={() => setPresets(false)}>
          <div className="btn-group btn-group--stack">
            {PRESET_IDS.map((preset) => (
              <Button
                key={preset}
                variant="secondary"
                locked={dashboard.saving}
                onPress={() => {
                  setPresets(false);
                  dashboard.change(editablePreset(preset, registry), null);
                  toast.show({ text: tWidgets(`dashboard.preset.${preset}`), tone: 'info' });
                }}
              >
                {tWidgets(`dashboard.preset.${preset}`)}
              </Button>
            ))}
          </div>
        </BottomSheet>
        <BottomSheet open={adding} title={tWidgets('dashboard.add')} onClose={() => setAdding(false)}>
          {full ? (
            <p role="status">{tWidgets('dashboard.tooMany', { max: String(MAX_WIDGETS) })}</p>
          ) : (
            <ul className="dashboard__available">
              {available.map((spec) => (
                <li key={spec.type}>
                  <Button
                    variant="secondary"
                    onPress={() => {
                      if (!spec.configKeys?.length) return add(spec.type);
                      // The chooser pushes its own history entry: open it only once this sheet has taken back its own.
                      afterDialogClosed(() => setChoosing(spec.type));
                      setAdding(false);
                    }}
                  >
                    {ctx.titleOf(spec.type)}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </BottomSheet>
        <BottomSheet
          open={choosing !== null}
          title={choosing ? ctx.titleOf(choosing) : ''}
          onClose={() => setChoosing(null)}
        >
          {choosing ? ctx.views[choosing]?.configure?.((config) => add(choosing, config)) : null}
        </BottomSheet>
      </div>
      {/* Gata and Anulează stay on screen while the list scrolls: a sibling of the list, so it sticks along all of it. */}
      <div className="dashboard__save btn-group">
        <Button variant="primary" busy={dashboard.saving} onPress={() => void dashboard.done()}>
          {tWidgets('dashboard.done')}
        </Button>
        <Button variant="secondary" locked={dashboard.saving} onPress={dashboard.cancel}>
          {tWidgets('dashboard.cancel')}
        </Button>
      </div>
    </>
  );
}
