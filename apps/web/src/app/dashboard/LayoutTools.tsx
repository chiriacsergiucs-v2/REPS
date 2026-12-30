// The layout tools of edit mode (F-098, ADR-054): named layouts (save, use, update, rename, duplicate, delete) and the
// layout file (export, import). A used or imported layout becomes the draft, so "Gata" keeps it and "Înapoi cu un pas"
// takes it back. In EditMode's chunk, so the start bundle does not carry it.
import { useRef, useState, type ReactElement } from 'react';
import {
  copyName,
  importErrorText,
  MAX_LAYOUT_NAME,
  namedErrorText,
  prepareLayout,
} from '@reps/app-core/named-layouts';
import { pendingKey, runWithPending } from '@reps/backend';
import { tWidgets } from '@reps/i18n/widgets';
import { exportLayout, importLayout, MAX_IMPORT_BYTES } from '@reps/shared/dashboard-file';
import type { DashboardLayout } from '@reps/shared/dashboard';
import type { NamedLayout } from '../../domains/identity/index.ts';
import { BottomSheet, Button, TextField, useToast } from '../../ui-kit/index.ts';
import { useServices } from '../services.tsx';
import type { EditContext } from './edit-context.ts';

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function LayoutTools({ ctx }: { ctx: EditContext }): ReactElement {
  const toast = useToast();
  const { data } = useServices();
  const { dashboard, registry, accountId } = ctx;
  const { surface } = dashboard.layout;
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<NamedLayout[] | null>(null);
  const [name, setName] = useState('');
  const [renaming, setRenaming] = useState<NamedLayout | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const reload = async () => {
    const read = await data.identity.listNamedLayouts({ surface });
    if (read.ok) {
      setList(read.value);
      // A layout changed elsewhere is renamed from its saved revision, not the one first picked.
      setRenaming((held) => (held ? (read.value.find((l) => l.id === held.id) ?? null) : null));
    } else setProblem(namedErrorText(read.error));
  };
  const say = (text: string) => toast.show({ text, tone: 'info' });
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
      (operationId) => data.identity.saveNamedLayout(request, { operationId, accountId }),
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
      (operationId) => data.identity.deleteNamedLayout({ id: layout.id }, { operationId, accountId }),
    );
    if (gone.ok) say(tWidgets('dashboard.layouts.deleted', { name: layout.name }));
    else setProblem(namedErrorText(gone.error));
    setDeleting(null);
    await reload();
    setBusy(false);
  };

  const use = async (layout: NamedLayout) => {
    const connections = ctx.connections ? await ctx.connections() : [];
    const ready = prepareLayout(layout.layout, {
      registry,
      enabled: ctx.enabled,
      connections,
      titleOf: ctx.titleOf,
    });
    if (!ready) return setProblem(namedErrorText({ kind: 'invalid' }));
    dashboard.change(ready.layout, null);
    say(ready.message ?? tWidgets('dashboard.layouts.used', { name: layout.name }));
    close();
  };

  const exportFile = () => {
    const out = exportLayout(dashboard.layout, registry);
    download('reps-aranjament.json', out.text);
    if (out.omitted.length > 0) say(tWidgets('dashboard.file.omitted'));
  };

  const importFile = async (picked: File) => {
    setProblem(null);
    if (picked.size > MAX_IMPORT_BYTES) return setProblem(importErrorText({ kind: 'too_large' }));
    const text = await picked.text().catch(() => null);
    if (text === null) return setProblem(importErrorText({ kind: 'not_a_layout' }));
    const read = importLayout(text, surface, registry, (type, singleton) =>
      singleton ? type : `${type}-${crypto.randomUUID().slice(0, 8)}`,
    );
    if (!read.ok) return setProblem(importErrorText(read.error));
    dashboard.change(read.value, null);
    say(tWidgets('dashboard.file.imported'));
    close();
  };

  const locked = busy || dashboard.saving;
  const named = (action: string, layout: string) => tWidgets('dashboard.action', { action, widget: layout });

  return (
    <>
      <Button
        variant="secondary"
        locked={dashboard.saving}
        onPress={() => {
          setOpen(true);
          void reload();
        }}
      >
        {tWidgets('dashboard.layouts')}
      </Button>
      <BottomSheet open={open} title={tWidgets('dashboard.layouts')} onClose={close}>
        {problem ? <p role="alert">{problem}</p> : null}
        <TextField
          label={tWidgets('dashboard.layouts.name')}
          value={name}
          onChange={setName}
          maxLength={MAX_LAYOUT_NAME}
        />
        <Button
          variant="primary"
          busy={busy}
          onPress={() => void write({ name, layout: renaming ? renaming.layout : dashboard.layout, of: renaming })}
        >
          {tWidgets(renaming ? 'dashboard.layouts.saveName' : 'dashboard.layouts.save')}
        </Button>
        {list?.length === 0 ? <p>{tWidgets('dashboard.layouts.empty')}</p> : null}
        <ul className="dashboard__layouts">
          {(list ?? []).map((layout) => (
            <li key={layout.id} aria-label={layout.name}>
              <strong>{layout.name}</strong>
              <div className="dashboard__layout-actions">
                <Button
                  variant="secondary"
                  locked={locked}
                  accessibleName={named(tWidgets('dashboard.layouts.use'), layout.name)}
                  onPress={() => void use(layout)}
                >
                  {tWidgets('dashboard.layouts.use')}
                </Button>
                <Button
                  variant="text"
                  locked={locked}
                  accessibleName={named(tWidgets('dashboard.layouts.update'), layout.name)}
                  onPress={() => void write({ name: layout.name, layout: dashboard.layout, of: layout })}
                >
                  {tWidgets('dashboard.layouts.update')}
                </Button>
                <Button
                  variant="text"
                  locked={locked}
                  accessibleName={named(tWidgets('dashboard.layouts.rename'), layout.name)}
                  onPress={() => {
                    setRenaming(layout);
                    setName(layout.name);
                  }}
                >
                  {tWidgets('dashboard.layouts.rename')}
                </Button>
                <Button
                  variant="text"
                  locked={locked}
                  accessibleName={named(tWidgets('dashboard.layouts.duplicate'), layout.name)}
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
                >
                  {tWidgets('dashboard.layouts.duplicate')}
                </Button>
                {deleting === layout.id ? (
                  <>
                    <Button
                      variant="danger"
                      locked={locked}
                      accessibleName={named(tWidgets('dashboard.layouts.confirmDelete'), layout.name)}
                      onPress={() => void remove(layout)}
                    >
                      {tWidgets('dashboard.layouts.confirmDelete')}
                    </Button>
                    <Button variant="text" onPress={() => setDeleting(null)}>
                      {tWidgets('dashboard.layouts.keep')}
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="text"
                    locked={locked}
                    accessibleName={named(tWidgets('dashboard.layouts.delete'), layout.name)}
                    onPress={() => setDeleting(layout.id)}
                  >
                    {tWidgets('dashboard.layouts.delete')}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
        <Button variant="secondary" onPress={exportFile}>
          {tWidgets('dashboard.file.export')}
        </Button>
        <Button variant="secondary" locked={locked} onPress={() => file.current?.click()}>
          {tWidgets('dashboard.file.import')}
        </Button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          className="visually-hidden"
          tabIndex={-1}
          aria-label={tWidgets('dashboard.file.import')}
          onChange={(e) => {
            const picked = e.target.files?.[0];
            e.target.value = '';
            if (picked) void importFile(picked);
          }}
        />
      </BottomSheet>
    </>
  );
}
