// The layout tools of edit mode on the phone (F-098, ADR-054; web: app/dashboard/LayoutTools.tsx): named layouts and the
// layout file. A used or imported layout becomes the draft, so "Gata" keeps it and "Înapoi cu un pas" takes it back.
// Widgets the phone does not draw stay in the layout, as in the rest of the host (AC-F098-07).
import {
  copyName,
  importErrorText,
  MAX_LAYOUT_NAME,
  namedErrorText,
  prepareLayout,
} from '@reps/app-core/named-layouts';
import { identityData, type NamedLayout } from '@reps/domain-identity';
import { t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import { exportLayout, importLayout, MAX_IMPORT_BYTES } from '@reps/shared/dashboard-file';
import type { ConnectionGrants, DashboardLayout, WidgetRegistry } from '@reps/shared/dashboard';
import type { AccountId } from '@reps/shared/ids';
import { AppText, BottomSheet, Button, TextField, useTheme } from '@reps/ui-native';
import { useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { newOperationId } from '../../platform/commands.ts';
import { pickJsonFile, shareCsvFile } from '../../platform/files.ts';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import type { Dashboard } from './useDashboard.ts';

export function LayoutTools({
  dashboard,
  accountId,
  registry,
  views,
  enabled,
  titleOf,
  connections,
}: {
  dashboard: Dashboard;
  accountId: AccountId;
  registry: WidgetRegistry;
  views: Readonly<Record<string, unknown>>;
  enabled: ReadonlySet<string>;
  titleOf: (type: string) => string;
  connections?: (() => Promise<readonly ConnectionGrants[] | null>) | undefined;
}) {
  const theme = useTheme();
  const { surface } = dashboard.layout;
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<NamedLayout[] | null>(null);
  const [name, setName] = useState('');
  const [renaming, setRenaming] = useState<NamedLayout | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // A typed name not yet saved keeps the sheet open on a tap outside.
  const dirty = name !== (renaming?.name ?? '');

  const say = (text: string) => AccessibilityInfo.announceForAccessibility(text);
  const reload = async () => {
    const read = await identityData.listNamedLayouts({ surface });
    if (read.ok) setList(read.value);
    else setProblem(namedErrorText(read.error));
  };
  const show = () => {
    setOpen(true);
    void reload();
  };
  const close = () => {
    setOpen(false);
    setRenaming(null);
    setDeleting(null);
    setProblem(null);
    setName('');
  };

  const write = async (input: { name: string; layout: DashboardLayout; of: NamedLayout | null }) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    const request = {
      surface,
      name: input.name,
      layout: input.layout,
      id: input.of?.id ?? null,
      baseRevision: input.of?.revision ?? null,
    };
    // A retry of the same save resends the held operation id (ADR-010).
    const saved = await runWithPending(
      pendingKey(accountId, 'identity_save_named_layout', request.id ?? 'new', request.name),
      request,
      (operationId) => identityData.saveNamedLayout(request, { operationId, accountId }),
    );
    if (saved.ok) {
      say(tWidgets('dashboard.layouts.saved', { name: saved.value.name }));
      setName('');
      setRenaming(null);
    } else setProblem(namedErrorText(saved.error));
    await reload();
    setBusy(false);
  };

  const remove = async (layout: NamedLayout) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    const gone = await runWithPending(
      pendingKey(accountId, 'identity_delete_named_layout', layout.id),
      { id: layout.id },
      (operationId) => identityData.deleteNamedLayout({ id: layout.id }, { operationId, accountId }),
    );
    if (gone.ok) say(tWidgets('dashboard.layouts.deleted', { name: layout.name }));
    else setProblem(namedErrorText(gone.error));
    setDeleting(null);
    await reload();
    setBusy(false);
  };

  const use = async (layout: NamedLayout) => {
    const grants = connections ? await connections() : [];
    const ready = prepareLayout(layout.layout, { registry, enabled, connections: grants, titleOf });
    if (!ready) return setProblem(namedErrorText({ kind: 'invalid' }));
    dashboard.change(ready.layout);
    say(ready.message ?? tWidgets('dashboard.layouts.used', { name: layout.name }));
    close();
  };

  const exportFile = async () => {
    const out = exportLayout(dashboard.layout, registry);
    if (!(await shareCsvFile({ fileName: 'reps-aranjament.json', text: out.text })))
      return setProblem(namedErrorText({ kind: 'invalid' }));
    if (out.omitted.length > 0) say(tWidgets('dashboard.file.omitted'));
  };

  const importFile = async () => {
    setProblem(null);
    const picked = await pickJsonFile(MAX_IMPORT_BYTES);
    if (picked === null) return;
    if (picked === 'too_large') return setProblem(importErrorText({ kind: 'too_large' }));
    if (picked === 'unreadable') return setProblem(importErrorText({ kind: 'not_a_layout' }));
    const read = importLayout(picked.text, surface, registry, (type, singleton) =>
      singleton ? type : `${type}-${String(newOperationId()).slice(0, 8)}`,
    );
    if (!read.ok) return setProblem(importErrorText(read.error));
    // A type this app has no view for is kept, as with a layout saved on the web.
    dashboard.change(read.value);
    say(tWidgets('dashboard.file.imported'));
    close();
  };

  const locked = busy || dashboard.saving;
  const named = (action: string, layout: string) => tWidgets('dashboard.action', { action, widget: layout });
  const hidden = dashboard.layout.widgets.some((w) => !views[w.type]);

  return (
    <>
      <Button label={tWidgets('dashboard.layouts')} variant="secondary" disabled={dashboard.saving} onPress={show} />
      <BottomSheet
        open={open}
        title={tWidgets('dashboard.layouts')}
        onClose={close}
        closeOnBackdrop={!dirty}
        footer={<Button label={t('action.close')} variant="secondary" onPress={close} />}
      >
        <View style={{ gap: theme.spacing.space2 }}>
          {problem ? <AppText accessibilityRole="alert">{problem}</AppText> : null}
          <TextField
            label={tWidgets('dashboard.layouts.name')}
            value={name}
            onChangeText={setName}
            maxLength={MAX_LAYOUT_NAME}
          />
          <Button
            label={tWidgets(renaming ? 'dashboard.layouts.saveName' : 'dashboard.layouts.save')}
            disabled={locked}
            onPress={() => void write({ name, layout: renaming ? renaming.layout : dashboard.layout, of: renaming })}
          />
          {list?.length === 0 ? <AppText>{tWidgets('dashboard.layouts.empty')}</AppText> : null}
          {(list ?? []).map((layout) => (
            <View key={layout.id} style={{ gap: theme.spacing.space2 }}>
              <AppText accessibilityRole="header">{layout.name}</AppText>
              <Button
                label={named(tWidgets('dashboard.layouts.use'), layout.name)}
                variant="secondary"
                disabled={locked}
                onPress={() => void use(layout)}
              />
              <Button
                label={named(tWidgets('dashboard.layouts.update'), layout.name)}
                variant="secondary"
                disabled={locked}
                onPress={() => void write({ name: layout.name, layout: dashboard.layout, of: layout })}
              />
              <Button
                label={named(tWidgets('dashboard.layouts.rename'), layout.name)}
                variant="secondary"
                disabled={locked}
                onPress={() => {
                  setRenaming(layout);
                  setName(layout.name);
                }}
              />
              <Button
                label={named(tWidgets('dashboard.layouts.duplicate'), layout.name)}
                variant="secondary"
                disabled={locked}
                onPress={() =>
                  void write({
                    name: copyName(
                      layout.name,
                      (list ?? []).map((n) => n.name),
                    ),
                    layout: layout.layout,
                    of: null,
                  })
                }
              />
              {deleting === layout.id ? (
                <>
                  <Button
                    label={named(tWidgets('dashboard.layouts.confirmDelete'), layout.name)}
                    variant="danger"
                    disabled={locked}
                    onPress={() => void remove(layout)}
                  />
                  <Button
                    label={tWidgets('dashboard.layouts.keep')}
                    variant="secondary"
                    onPress={() => setDeleting(null)}
                  />
                </>
              ) : (
                <Button
                  label={named(tWidgets('dashboard.layouts.delete'), layout.name)}
                  variant="secondary"
                  disabled={locked}
                  onPress={() => setDeleting(layout.id)}
                />
              )}
            </View>
          ))}
          <Button label={tWidgets('dashboard.file.export')} variant="secondary" onPress={() => void exportFile()} />
          {hidden ? <AppText color="muted">{tWidgets('dashboard.file.hidden')}</AppText> : null}
          <Button
            label={tWidgets('dashboard.file.import')}
            variant="secondary"
            disabled={locked}
            onPress={() => void importFile()}
          />
        </View>
      </BottomSheet>
    </>
  );
}
