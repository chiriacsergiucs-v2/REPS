// The Expo app's dashboard host (F-098, ADR-033, Task 759; spec SCR-010 and SCR-069, WCAG 2.2 SC 2.5.7): the widgets of one
// surface in list order on the same 2-column rules as the web (S half width, M and L full width, L double height), and an
// edit mode where every change has a button: move up and down, size, remove, add, reset, done and cancel. Dragging by a
// widget's handle is an enhancement over the move buttons (Task 760) and calls the same move. Each change goes through the
// shared model (C-PL-06), is announced to a screen reader and is saved by C-ID-14 with the base revision. A type with
// config is chosen when added and can be configured again. Types the app knows but has no native view for stay in the
// layout, are not drawn and cannot be added here, so saving from the phone never loses a widget added on the web
// (AC-F098-07).
import { identityData } from '@reps/domain-identity';
import { t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import { FOOD_TODAY } from '@reps/shared/dashboard-specs';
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
  type WidgetRegistry,
  type WidgetSize,
} from '@reps/shared/dashboard';
import { editablePreset, PRESET_IDS } from '@reps/shared/dashboard-presets';
import type { ConnectionGrants } from '@reps/shared/dashboard';
import type { AccountId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import {
  AppText,
  BottomSheet,
  Button,
  Icon,
  IconButton,
  MIN_TARGET,
  OfflineBanner,
  Surface,
  TextButton,
  useReduceMotion,
  useTheme,
} from '@reps/ui-native';
import { confirmDiscard } from '../confirm-discard.ts';
import { LeaveScope, useConfirmLeave, useLeaveScope } from '../use-confirm-leave.ts';
import { WidgetBoundary } from '../ErrorBoundary.tsx';
import { WidgetContext } from '../widget-context.ts';
import { useState, type ReactNode } from 'react';
import { AccessibilityInfo, useWindowDimensions, View } from 'react-native';
import Sortable from 'react-native-sortables';
import { newOperationId } from '../../platform/commands.ts';
import { useOnline } from '../../platform/network.ts';
import { LayoutTools } from './LayoutTools.tsx';
import { useDashboard, type DashboardInput } from './useDashboard.ts';

type Config = Readonly<Record<string, string>>;

export type NativeViews = Readonly<
  Record<
    string,
    {
      title: () => string;
      render: (placement: WidgetPlacement) => ReactNode;
      /** A type with config: the chooser shown when it is added and by "Configurează"; it calls `onPick`. */
      configure?: (onPick: (config: Config) => void) => ReactNode;
    }
  >
>;

/** With reduced motion on, a drag neither scales, fades nor glides. */
const STILL = {
  activationAnimationDuration: 0,
  dropAnimationDuration: 0,
  activeItemScale: 1,
  activeItemShadowOpacity: 0,
  inactiveItemOpacity: 1,
  itemEntering: null,
  itemExiting: null,
} as const;

/** The one sheet of edit mode: the list to add from, then a new or a placed widget's chooser. */
type Sheet = { kind: 'add' } | { kind: 'choose'; type: string } | { kind: 'configure'; id: string; type: string };

const SIZE_KEY = {
  S: 'dashboard.size.small',
  M: 'dashboard.size.medium',
  L: 'dashboard.size.large',
} as const satisfies Record<WidgetSize, string>;

export type HostProps = {
  surface: DashboardInput['surface'];
  accountId: AccountId;
  /** Every type of the surface this build knows (the layout is validated against it), whether or not it has a view here. */
  registry: WidgetRegistry;
  /** The types this app can draw; only these can be added. */
  views: NativeViews;
  enabled: ReadonlySet<string>;
  titleOf: (type: string) => string;
  connections?: () => Promise<readonly ConnectionGrants[] | null>;
  /** The surface's default layout, when it is not the registry's `inDefault` types. */
  defaults?: DashboardLayout;
  /** Shown when the list holds no widget (SCR-069 Empty). */
  empty?: string;
};

const newWidgetId = (type: string, singleton: boolean) =>
  singleton ? type : `${type}-${String(newOperationId()).slice(0, 8)}`;

/** The view's render runs as a component, so a fault in it too is caught by the widget's boundary. */
function WidgetBody({ render, placement }: { render: NativeViews[string]['render']; placement: WidgetPlacement }) {
  return render(placement);
}

export function DashboardHost({
  surface,
  accountId,
  registry,
  views,
  enabled,
  titleOf,
  connections,
  empty,
  defaults,
}: HostProps) {
  const theme = useTheme();
  const online = useOnline();
  const reduceMotion = useReduceMotion();
  // At a large font a half-width widget clips its text (1.4.4).
  const { fontScale } = useWindowDimensions();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  // Each card sits in the sortable's own cell, which is as wide as its content, so a percentage width cannot resolve
  // against the grid: the cards take pixel widths from the measured grid.
  const [gridWidth, setGridWidth] = useState(0);
  const half = Math.floor((gridWidth - theme.spacing.space2) / 2);
  const dashboard = useDashboard({
    surface,
    accountId,
    identity: identityData,
    registry,
    known: registry,
    enabled,
    titleOf,
    ...(connections ? { connections } : {}),
    ...(defaults ? { defaults } : {}),
  });
  const { layout } = dashboard;
  // One leave guard for the route: the layout draft and what a widget's own form reports.
  const widgets = useLeaveScope();
  useConfirmLeave(dashboard.dirty || widgets.dirty);
  const visible = layout.widgets.filter((w) => views[w.type]);
  const say = (text: string) => AccessibilityInfo.announceForAccessibility(text);
  const apply = (next: Result<DashboardLayout, EditError>, announce: string) => {
    if (!next.ok) return;
    dashboard.change(next.value);
    say(announce);
  };
  const indexOf = (id: string) => layout.widgets.findIndex((w) => w.id === id);

  // `position` counts the widgets shown here; the layout may also hold types without a view in this app.
  const moveTo = (placement: WidgetPlacement, position: number) => {
    const neighbour = visible[position];
    if (!neighbour || neighbour.id === placement.id || dashboard.saving) return;
    const to = indexOf(neighbour.id);
    apply(
      moveWidget(layout, placement.id, to),
      tWidgets('dashboard.moved', {
        widget: titleOf(placement.type),
        position: String(position + 1),
        total: String(visible.length),
      }),
    );
  };
  const move = (placement: WidgetPlacement, direction: -1 | 1) =>
    moveTo(placement, visible.findIndex((w) => w.id === placement.id) + direction);

  const present = new Set(layout.widgets.map((w) => w.type));
  const available = registry.filter((spec) => views[spec.type] && (!spec.singleton || !present.has(spec.type)));
  const full = layout.widgets.length >= MAX_WIDGETS;
  const add = (type: string, config: Config = {}) => {
    const spec = registry.find((s) => s.type === type);
    if (!spec || dashboard.saving) return;
    setSheet(null);
    const next = addWidget(layout, registry, type, newWidgetId(type, spec.singleton), config);
    if (!next.ok) {
      if (next.error.kind === 'too_many_widgets') say(tWidgets('dashboard.tooMany', { max: String(MAX_WIDGETS) }));
      return;
    }
    dashboard.change(next.value);
    say(tWidgets('dashboard.added', { widget: titleOf(type) }));
  };

  const pick = (type: string) => {
    const spec = registry.find((s) => s.type === type);
    if (spec?.configKeys?.length && views[type]?.configure) return setSheet({ kind: 'choose', type });
    add(type);
  };

  const configure = (id: string, type: string, config: Config) => {
    setSheet(null);
    if (dashboard.saving) return;
    apply(configureWidget(layout, registry, id, config), tWidgets('dashboard.configured', { widget: titleOf(type) }));
  };

  const sheetTitle = !sheet
    ? ''
    : sheet.kind === 'add'
      ? tWidgets('dashboard.add')
      : sheet.kind === 'choose'
        ? titleOf(sheet.type)
        : tWidgets('dashboard.action', {
            action: tWidgets('dashboard.configure'),
            widget: titleOf(sheet.type),
          });

  const cards = visible.map((placement, index) => {
    const view = views[placement.type];
    const spec = registry.find((s) => s.type === placement.type);
    if (!view) return null;
    const title = view.title();
    const name = (action: string) => tWidgets('dashboard.action', { action, widget: title });
    return (
      <View
        key={placement.id}
        testID="dashboard-widget"
        style={{
          width: !gridWidth ? '100%' : placement.size === 'S' && fontScale <= 1.3 ? half : gridWidth,
          minHeight: placement.size === 'L' ? 240 : undefined,
        }}
      >
        <Surface
          style={{
            padding: placement.size === 'S' ? theme.spacing.space4 : theme.spacing.space6,
            gap: theme.spacing.space2,
            flexGrow: 1,
          }}
        >
          <View
            style={
              // The calorie card heads itself; the widget title stays for a screen reader.
              placement.type === FOOD_TODAY.type && !dashboard.editing
                ? // Not opacity 0: VoiceOver skips a fully transparent view.
                  { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0.02 }
                : { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space2 }
            }
          >
            <View style={{ flex: 1 }}>
              <AppText accessibilityRole="header">{title}</AppText>
            </View>
            {dashboard.editing && visible.length > 1 ? (
              <Sortable.Handle>
                {/* A touch gesture only; a screen reader uses the move buttons. */}
                <View
                  testID="dashboard-drag-handle"
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={{ width: MIN_TARGET, height: MIN_TARGET, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Icon name="more-vertical" color={theme.colors.ink} />
                </View>
              </Sortable.Handle>
            ) : null}
          </View>
          <WidgetContext.Provider value={{ name: title, editing: dashboard.editing }}>
            <WidgetBoundary>
              <WidgetBody render={view.render} placement={placement} />
            </WidgetBoundary>
          </WidgetContext.Provider>
          {dashboard.editing ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing.space2 }}>
              {/* Both stay and are disabled at the ends, so screen-reader focus is not lost. */}
              <IconButton
                icon="chevron-up"
                label={name(tWidgets('dashboard.moveUp'))}
                disabled={dashboard.saving || index === 0}
                onPress={() => move(placement, -1)}
              />
              <IconButton
                icon="chevron-down"
                label={name(tWidgets('dashboard.moveDown'))}
                disabled={dashboard.saving || index === visible.length - 1}
                onPress={() => move(placement, 1)}
              />
              {spec && spec.sizes.length > 1
                ? spec.sizes
                    .filter((size) => size !== placement.size)
                    .map((size) => (
                      <Button
                        key={size}
                        label={tWidgets(SIZE_KEY[size])}
                        accessibilityLabel={name(`${tWidgets('dashboard.size')}: ${tWidgets(SIZE_KEY[size])}`)}
                        variant="secondary"
                        disabled={dashboard.saving}
                        onPress={() =>
                          apply(
                            resizeWidget(layout, registry, placement.id, size),
                            tWidgets('dashboard.resized', { widget: title, size: tWidgets(SIZE_KEY[size]) }),
                          )
                        }
                      />
                    ))
                : null}
              {spec?.configKeys?.length && view.configure ? (
                <IconButton
                  icon="pencil"
                  label={name(tWidgets('dashboard.configure'))}
                  disabled={dashboard.saving}
                  onPress={() => setSheet({ kind: 'configure', id: placement.id, type: placement.type })}
                />
              ) : null}
              {spec?.removable ? (
                <IconButton
                  icon="trash"
                  label={name(tWidgets('dashboard.remove'))}
                  variant="danger"
                  disabled={dashboard.saving}
                  onPress={() =>
                    apply(
                      removeWidget(layout, registry, placement.id),
                      tWidgets('dashboard.removed', { widget: title }),
                    )
                  }
                />
              ) : null}
            </View>
          ) : null}
        </Surface>
      </View>
    );
  });

  // The client home starts with its cards (the Astăzi drawing); the trainer home keeps the button on top.
  const customize = (
    <>
      {dashboard.editing ? null : (
        <TextButton label={t('dashboard.edit')} disabled={!online} onPress={dashboard.edit} />
      )}
      {!online && !dashboard.editing ? <AppText color="muted">{t('dashboard.offline')}</AppText> : null}
    </>
  );

  return (
    <View style={{ gap: theme.spacing.space4 }}>
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      {surface === 'client_home' ? null : customize}
      {dashboard.message ? (
        <AppText accessibilityLiveRegion="polite" accessibilityRole="alert">
          {dashboard.message}
        </AppText>
      ) : null}
      {visible.length === 0 && empty ? <AppText>{empty}</AppText> : null}
      <View testID="dashboard-grid" onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}>
        {/* Outside the grid: it takes each direct child as one draggable card. */}
        <LeaveScope value={widgets.hold}>
          <Sortable.Flex
            customHandle
            sortEnabled={dashboard.editing && !dashboard.saving}
            flexDirection="row"
            flexWrap="wrap"
            gap={theme.spacing.space2}
            width="fill"
            // Cards move only when the user moves them: on opening they would slide while the screen fades in (Task 1077).
            itemsLayoutTransitionMode={dashboard.editing ? 'all' : 'reorder'}
            onDragEnd={({ fromIndex, toIndex }) => {
              const dragged = visible[fromIndex];
              if (dragged) moveTo(dragged, toIndex);
            }}
            {...(reduceMotion ? STILL : {})}
          >
            {cards}
          </Sortable.Flex>
        </LeaveScope>
      </View>
      {surface === 'client_home' ? customize : null}
      {dashboard.editing ? (
        <View style={{ gap: theme.spacing.space2 }}>
          <Button
            label={tWidgets('dashboard.undo')}
            variant="secondary"
            disabled={dashboard.saving || !dashboard.canUndo}
            onPress={dashboard.undo}
          />
          <Button
            label={tWidgets('dashboard.redo')}
            variant="secondary"
            disabled={dashboard.saving || !dashboard.canRedo}
            onPress={dashboard.redo}
          />
          <LayoutTools
            dashboard={dashboard}
            accountId={accountId}
            registry={registry}
            views={views}
            enabled={enabled}
            titleOf={titleOf}
            connections={connections}
          />
          <Button
            label={tWidgets('dashboard.add')}
            variant="secondary"
            disabled={dashboard.saving}
            onPress={() => setSheet({ kind: 'add' })}
          />
          {surface === 'client_home'
            ? PRESET_IDS.map((preset) => (
                <Button
                  key={preset}
                  label={tWidgets(`dashboard.preset.${preset}`)}
                  variant="secondary"
                  disabled={dashboard.saving}
                  onPress={() => {
                    dashboard.change(editablePreset(preset, registry));
                    say(tWidgets(`dashboard.preset.${preset}`));
                  }}
                />
              ))
            : null}
          <Button
            label={tWidgets('dashboard.reset')}
            variant="secondary"
            disabled={dashboard.saving}
            onPress={dashboard.reset}
          />
          <Button
            label={tWidgets('dashboard.done')}
            disabled={dashboard.saving}
            onPress={() => void dashboard.done()}
          />
          <Button
            label={tWidgets('dashboard.cancel')}
            variant="secondary"
            disabled={dashboard.saving}
            onPress={() =>
              dashboard.dirty ? confirmDiscard(dashboard.cancel, t('dialog.discard.title')) : dashboard.cancel()
            }
          />
          <BottomSheet
            open={sheet !== null}
            title={sheetTitle}
            onClose={() => setSheet(null)}
            footer={<Button label={t('action.close')} variant="secondary" onPress={() => setSheet(null)} />}
          >
            {sheet?.kind === 'choose' ? (
              views[sheet.type]?.configure?.((config) => add(sheet.type, config))
            ) : sheet?.kind === 'configure' ? (
              views[sheet.type]?.configure?.((config) => configure(sheet.id, sheet.type, config))
            ) : full ? (
              <AppText>{tWidgets('dashboard.tooMany', { max: String(MAX_WIDGETS) })}</AppText>
            ) : (
              <View style={{ gap: theme.spacing.space2 }}>
                {available.map((spec) => (
                  <Button
                    key={spec.type}
                    label={titleOf(spec.type)}
                    variant="secondary"
                    disabled={dashboard.saving}
                    onPress={() => pick(spec.type)}
                  />
                ))}
              </View>
            )}
          </BottomSheet>
        </View>
      ) : null}
    </View>
  );
}
